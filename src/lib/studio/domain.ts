// Canonical Contracts for VAS Studio V13 — Intelligent Creative Execution Hub.
// Strictly Frontend-Only. Preserves canonical ownership in Library, AI System, Creative Workflows, Pre-Production, and Channels.

export type ID = string;

export interface RevisionRef {
  entityId: ID;
  revisionId: ID;
  workspaceId?: ID;
  projectId?: ID;
  module?: string;
  entityType?: string;
  label?: string;
}

export interface AssetVersionRef {
  assetId: ID;
  assetVersionId: ID;
  workspaceId?: ID;
  projectId?: ID;
  mediaType?: 'video' | 'audio' | 'image' | 'graphics';
  rightsStatus?: 'CLEARED_FOR_USE' | 'DOCUMENTED' | 'RESTRICTED' | 'EXPIRED' | 'UNKNOWN';
}

export type ProviderDomain =
  | 'editorial'
  | 'motion'
  | 'color'
  | 'audio'
  | 'graphics'
  | 'vfx'
  | 'restoration'
  | 'timing'
  | 'captions'
  | 'templates'
  | 'dynamic-data'
  | 'delivery'
  | 'generation';

export type TransportMode = 'manual' | 'api' | 'cli' | 'mcp' | 'native-control';

export type CapabilityEvidenceLevel = 'unknown' | 'documented' | 'available' | 'verified';

export type CapabilitySupport = 'supported' | 'conditional' | 'unsupported' | 'unknown';

export type Gate03CoverageState =
  | 'requirement-exists'
  | 'provider-candidate-identified'
  | 'documented-by-provider'
  | 'availability-detected'
  | 'verified-tested'
  | 'conditional'
  | 'unsupported'
  | 'unknown'
  | 'deferred';

export interface Gate03CapabilityRequirement {
  id: ID;
  domain: Exclude<ProviderDomain, 'generation'>;
  label: string;
  expectedBehavior: string;
  coverageState: Gate03CoverageState;
  candidateProviderIds: readonly ID[];
  adapterRequirement: string;
  compatibilityConstraints: string;
  verificationEvidence: string;
  knownLimitations: string;
  alternativeWorkflow: string;
  manualFallback: string;
}

export interface CapabilityEvidence {
  id: ID;
  level: CapabilityEvidenceLevel;
  sourceRef?: string;
  providerVersion?: string;
  adapterVersion?: string;
  platform?: string;
  observedAt?: string;
  simulation: boolean;
}

export interface CapabilityEntry {
  id: ID;
  domain: ProviderDomain;
  label: string;
  operationContractRef: RevisionRef;
  support: CapabilitySupport;
  evidenceRefs: readonly ID[];
  requiredPermissionIds: readonly ID[];
  limitations: readonly string[];
}

export interface ProviderDescriptor {
  id: ID;
  displayName: string;
  vendorOrProject: string;
  roleSummary: string;
  domains: readonly ProviderDomain[];
  candidateTransportModes: readonly TransportMode[];
  supportedFormats: readonly string[];
  integrationPriority: 'primary-poc' | 'secondary' | 'candidate';
  documentationRefs: readonly string[];
  licenseRef: string;
  knownLimitations: readonly string[];
}

export interface ProviderInstallation {
  id: ID;
  providerId: ID;
  versionLabel?: string;
  installationRef?: string;
  adapterVersion?: string;
  transportModes: readonly TransportMode[];
  availability: 'simulated-available' | 'not-configured' | 'unavailable' | 'unknown';
  simulation: true;
}

export interface CapabilitySnapshot {
  id: ID;
  providerId: ID;
  installationId: ID;
  sessionId?: ID;
  providerVersion?: string;
  adapterVersion?: string;
  capturedAt: string;
  capabilities: readonly CapabilityEntry[];
  simulation: true;
}

export interface CapabilityRouteCandidate {
  providerId: ID;
  capabilityId: ID;
  suitability:
    'eligible-for-simulation' | 'conditional' | 'manual-only' | 'blocked' | 'not-verified';
  reasons: readonly string[];
  missingRequirements: readonly string[];
  evidenceRefs: readonly ID[];
  manualGuidance: string;
}

export interface ExternalDocumentBinding {
  id: ID;
  workspaceId: ID;
  projectId: ID;
  providerId: ID;
  nativeDocumentRef: string;
  canonicalDocumentId: ID;
  title: string;
  purpose:
    | 'main-cut'
    | 'rough-cut'
    | 'short-cut'
    | 'vertical-cut'
    | 'audio'
    | 'motion'
    | 'vfx'
    | 'experimental';
  lastObservedRevisionId?: ID;
  canonicalOwnerProviderId: ID;
  status: 'active' | 'archived' | 'unresolved' | 'stale';
}

export type CreativeSessionState =
  | 'detected'
  | 'launching'
  | 'connecting'
  | 'ready'
  | 'active'
  | 'disconnected'
  | 'recovering'
  | 'closed'
  | 'error';

export interface CreativeSession {
  id: ID;
  workspaceId: ID;
  projectId: ID;
  providerId: ID;
  installationId: ID;
  documentBindingId?: ID;
  capabilitySnapshotId?: ID;
  observedRevisionId?: ID;
  permissionScopeIds: readonly ID[];
  pendingCommandIds: readonly ID[];
  state: CreativeSessionState;
  lastObservedAt?: string;
  simulation: true;
}

export interface DocumentOwnershipObservation {
  id: ID;
  canonicalDocumentId: ID;
  ownerProviderId: ID;
  ownerSessionId?: ID;
  contendingSessionId?: ID;
  mode: 'exclusive-writer-observed' | 'read-only' | 'conflict' | 'unknown';
  observedRevisionId?: ID;
  observedAt: string;
  simulation: true;
}

export type RevisionSyncState =
  | 'in-sync'
  | 'local-reference-stale'
  | 'external-document-changed'
  | 'unsaved-external-changes'
  | 'conflict-detected'
  | 'reconciliation-required'
  | 'unknown';

export interface DocumentSnapshot {
  id: ID;
  documentBindingId: ID;
  providerId: ID;
  revisionId: ID;
  title: string;
  sequenceCount: number;
  durationFrames: number;
  frameRate: RationalFrameRate;
  dirtyState: 'clean' | 'unsaved' | 'unknown';
  offlineMediaState: 'none-reported' | 'present' | 'unknown';
  appliedParameters: Readonly<Record<string, string | number | boolean>>;
  boundAssetIds: readonly ID[];
  observedAt: string;
  source: 'fixture' | 'simulated-reconciliation';
  simulation: true;
}

export interface RationalFrameRate {
  numerator: number;
  denominator: number;
  dropFrame?: boolean;
  variableFrameRate?: boolean;
}

export interface FramePosition {
  frame: number;
  rate: RationalFrameRate;
}

export interface FrameRange {
  startFrame: number;
  durationFrames: number;
  rate: RationalFrameRate;
}

export interface StudioTemporalReference {
  id: ID;
  label: string;
  contextRef: RevisionRef;
  timeDomain: 'source-media' | 'sequence' | 'content';
  range: FrameRange;
  documentRevisionRef?: RevisionRef;
}

export interface CreativeIntentLock {
  id: ID;
  revisionId: ID;
  sceneRef: RevisionRef;
  maxDurationFrames: number;
  preserveFactualMeaning: boolean;
  preserveQuotationIntegrity: boolean;
  maintainScene02Continuity: boolean;
  brandPolicyRef: RevisionRef;
  disallowUnapprovedAssetReplacement: boolean;
}

export interface StudioSceneRecord {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  projectId: ID;
  code: string;
  title: string;
  executionStatus: 'approved' | 'in-progress' | 'review-required' | 'missing-assets';
  narrativeObjective: string;
  creativeIntent: string;
  scriptBlockRef: RevisionRef;
  storyboardRef: RevisionRef;
  shotRefs: readonly RevisionRef[];
  workflowRef?: RevisionRef;
  brandPolicyRef: RevisionRef;
  evidenceClaimRefs: readonly RevisionRef[];
  contentRange: FrameRange;
  constraints: readonly string[];
  continuityRequirements: readonly string[];
  productionNotes: string;
  assetSummary: {
    videoRefs: readonly AssetVersionRef[];
    audioRefs: readonly AssetVersionRef[];
    imageRefs: readonly AssetVersionRef[];
    voiceoverRefs: readonly AssetVersionRef[];
  };
  defaultDocumentBindingId: ID;
  previewSource: PreviewSource;
  resolutionLabel: string;
  aspectRatio: '16:9' | '9:16' | '1:1';
  intentLock: CreativeIntentLock;
}

export type AiInteractionMode = 'advise' | 'plan' | 'teach' | 'execute';

export type CoachLearningStep =
  | 'explain'
  | 'guide'
  | 'demonstrate'
  | 'observe'
  | 'diagnose'
  | 'offer-assistance'
  | 'review-result';

export interface StudioSpecialistProfile {
  id: ID;
  name: string;
  role:
    | 'coordinator'
    | 'editorial-director'
    | 'visual-director'
    | 'cinematography-advisor'
    | 'motion-advisor'
    | 'audio-director'
    | 'narrative-critic'
    | 'continuity-advisor'
    | 'accessibility-advisor'
    | 'qc-advisor'
    | 'technical-advisor';
  deterministicController: boolean;
  activeByDefault: boolean;
  summary: string;
}

export interface AiRecommendationCard {
  id: ID;
  specialistId: ID;
  title: string;
  sceneRef: RevisionRef;
  temporalRefId?: ID;
  rationale: string;
  evidenceRefs: readonly RevisionRef[];
  expectedImpact: string;
  requiredCapabilityId: ID;
  riskClass: CommandRiskClass;
  estimatedResourceImpact: string;
  linkedProposalId?: ID;
  verificationState: CapabilityEvidenceLevel;
}

export interface CreativeCoachTopic {
  id: ID;
  domain: 'editorial-pacing' | 'motion-graphics';
  title: string;
  goal: string;
  whyCurrentFeelsSlowOrFlat: string;
  proposedTechnique: string;
  creativePrinciple: string;
  normalExternalWorkflowSteps: readonly string[];
  whatToInspectAfterward: string;
  practiceDiagnosticHint: string;
  safeDemoLabel: string;
}

export type CreativeOperation =
  | {
      kind: 'inspect-document';
      documentBindingId: ID;
    }
  | {
      kind: 'import-media';
      documentBindingId: ID;
      assetRefs: readonly AssetVersionRef[];
    }
  | {
      kind: 'prepare-trim';
      documentBindingId: ID;
      targetClipRef: string;
      proposedRange: FrameRange;
    }
  | {
      kind: 'apply-parameter';
      documentBindingId: ID;
      targetRef: string;
      parameterSchemaRef: RevisionRef;
      parameterKey: string;
      value: string | number | boolean;
    }
  | {
      kind: 'export-preview';
      documentBindingId: ID;
      exportProfileRef: RevisionRef;
    }
  | {
      kind: 'save-revision';
      documentBindingId: ID;
    };

export type CommandRiskClass =
  'read' | 'navigation' | 'edit' | 'structural' | 'file-operation' | 'external-action';

export interface ExecutionProposal {
  id: ID;
  revisionId: ID;
  title: string;
  priority: 'P0' | 'P1' | 'P2';
  workspaceId: ID;
  projectId: ID;
  sceneRef?: RevisionRef;
  documentBindingId: ID;
  proposedProviderId: ID;
  baseDocumentRevisionId: ID;
  contextSnapshotId: ID;
  capabilitySnapshotId: ID;
  origin: 'user' | 'agent' | 'skill' | 'creative-workflow';
  riskClass: CommandRiskClass;
  estimatedResourceImpact: string;
  operations: readonly CreativeOperation[];
  requiredCapabilityIds: readonly ID[];
  requiredPermissionIds: readonly ID[];
  rationale: string;
  impactSummary: readonly string[];
  predictedLimitations: readonly string[];
  status: 'draft' | 'validated' | 'awaiting-review' | 'approved' | 'rejected' | 'stale' | 'blocked';
}

export type CommandActor = 'user' | 'agent' | 'system';

export interface CreativeCommand {
  id: ID;
  contractVersion: string;
  workspaceId: ID;
  projectId: ID;
  sessionId: ID;
  proposalId?: ID;
  operation: CreativeOperation;
  riskClass: CommandRiskClass;
  actor: CommandActor;
  expectedRevisionId?: ID;
  capabilitySnapshotId: ID;
  authorizationId?: ID;
  idempotencyKey: string;
  simulation: true;
}

export type StudioApprovalStageKind =
  | 'proposal-acceptance'
  | 'execution-authorization'
  | 'artifact-creative-approval'
  | 'delivery-readiness'
  | 'registration-authorization';

export interface StudioAuthorization {
  id: ID;
  stage: StudioApprovalStageKind;
  workspaceId: ID;
  projectId: ID;
  proposalRevisionId: ID;
  documentBindingId: ID;
  expectedDocumentRevisionId: ID;
  capabilitySnapshotId: ID;
  allowedOperationIds: readonly ID[];
  policyRevisionId: ID;
  readinessReceiptRef?: RevisionRef;
  reviewer?: string;
  rationale?: string;
  decidedAt?: string;
  state: 'pending' | 'approved' | 'rejected' | 'revoked' | 'stale';
  expiresAt?: string;
  simulation: true;
}

export type CommandReceiptStatus =
  'rejected' | 'succeeded' | 'failed' | 'partial' | 'unknown-outcome';

export interface OperationStepOutcome {
  operationIndex: number;
  operationKind: CreativeOperation['kind'];
  status: 'succeeded' | 'failed' | 'skipped';
  detail: string;
}

export interface CommandReceipt {
  id: ID;
  commandId: ID;
  proposalId?: ID;
  sessionId: ID;
  status: CommandReceiptStatus;
  startedAt: string;
  completedAt?: string;
  beforeRevisionId?: ID;
  reportedAfterRevisionId?: ID;
  stepOutcomes: readonly OperationStepOutcome[];
  findings: readonly string[];
  candidateArtifactIds: readonly ID[];
  simulation: true;
}

export interface StudioEventEnvelope {
  id: ID;
  sessionId: ID;
  commandId?: ID;
  jobId?: ID;
  sequence: number;
  observedAt: string;
  kind:
    | 'session-state-changed'
    | 'capabilities-observed'
    | 'document-observed'
    | 'command-authorized'
    | 'command-dispatched'
    | 'receipt-received'
    | 'connection-lost'
    | 'job-state-changed'
    | 'reconciliation-completed'
    | 'artifact-staged';
  detail: string;
  relatedRecordId?: ID;
  simulation: true;
}

export interface ReconciliationRecord {
  id: ID;
  commandId: ID;
  receiptId?: ID;
  previousSnapshotId?: ID;
  observedSnapshotId?: ID;
  result: 'confirmed' | 'mismatch' | 'partial' | 'unresolved' | 'conflict';
  findings: readonly string[];
  recommendedAction: 'continue' | 'review' | 'inspect-again' | 'prepare-compensation' | 'stop';
  simulation: true;
}

export type StudioJobState =
  | 'draft'
  | 'awaiting-approval'
  | 'queued'
  | 'running'
  | 'completed'
  | 'review-required'
  | 'failed'
  | 'partial'
  | 'cancel-requested'
  | 'cancelling'
  | 'cancelled'
  | 'unknown-outcome'
  | 'completed-after-cancel'
  | 'unavailable';

export type ExternalProviderJobState =
  | 'not-dispatched'
  | 'queued'
  | 'processing'
  | 'cancel-confirmed'
  | 'completed'
  | 'failed'
  | 'unknown';

export interface StudioExecutionJob {
  id: ID;
  workspaceId: ID;
  projectId: ID;
  commandId: ID;
  providerId: ID;
  sessionId: ID;
  documentBindingId: ID;
  documentRevisionId: ID;
  title: string;
  state: StudioJobState;
  externalState: ExternalProviderJobState;
  simulatedProgressPct: number;
  estimatedMemoryGb: number;
  gpuResourceClass: 'none' | 'local-gpu-8gb' | 'local-gpu-16gb';
  estimatedDurationSec: number;
  candidateOutputIds: readonly ID[];
  failureFindings: readonly string[];
  recoveryOptions: readonly string[];
  createdAt: string;
  simulation: true;
}

export type PreviewSource =
  | {
      kind: 'local-video';
      src: string;
    }
  | {
      kind: 'local-poster';
      src: string;
    }
  | {
      kind: 'illustrative-svg';
      fixtureId: ID;
    }
  | {
      kind: 'unavailable';
      reason: string;
    };

export interface ExternalMediaBinding {
  id: ID;
  documentBindingId: ID;
  assetRef: AssetVersionRef;
  nativeMediaItemRef: string;
  renditionRef?: string;
  isProxyRendition: boolean;
  status: 'current' | 'stale' | 'missing' | 'unresolved';
}

export interface StudioArtifactCandidate {
  id: ID;
  versionLabel: string;
  title: string;
  summary: string;
  workspaceId: ID;
  projectId: ID;
  sceneRef: RevisionRef;
  sourceProposalId?: ID;
  sourceCommandId: ID;
  sourceReceiptId?: ID;
  sourceDocumentRevisionRef: RevisionRef;
  sourceAssetRefs: readonly AssetVersionRef[];
  mediaType: 'video' | 'audio' | 'image' | 'graphics' | 'document';
  stagingRef: string;
  previewSource: PreviewSource;
  technicalMeta: {
    resolution: string;
    aspectRatio: '16:9' | '9:16' | '1:1';
    durationFrames: number;
    frameRate: RationalFrameRate;
    codec: string;
    hasOfflineMedia: boolean;
    hasPlaceholders: boolean;
    hasCaptionsTrack: boolean;
  };
  reviewState: 'pending' | 'approved' | 'rejected' | 'stale';
  registrationState: 'not-requested' | 'requested' | 'simulated-registered' | 'blocked';
  registeredAssetRef?: AssetVersionRef;
  createdAt: string;
  simulation: true;
}

export interface StudioReviewFinding {
  id: ID;
  artifactRevisionRef: RevisionRef;
  layer: 'visual' | 'narrative' | 'evidence' | 'audio' | 'technical' | 'rights' | 'accessibility';
  severity: 'info' | 'warning' | 'blocking';
  basis:
    | 'human-review'
    | 'fixture-measurement'
    | 'simulated-agent-assessment'
    | 'owner-module-reference';
  waivableByPolicy: boolean;
  temporalReferenceId?: ID;
  timecodeLabel?: string;
  evidenceRefs: readonly ID[];
  message: string;
  resolutionState: 'open' | 'resolved' | 'accepted-exception' | 'unverified';
}

export interface QualityCheckResult {
  id: ID;
  label: string;
  artifactRevisionRef: RevisionRef;
  requirementRef: RevisionRef;
  outcome: 'pass' | 'fail' | 'not-tested' | 'not-applicable' | 'unknown';
  evidenceRefs: readonly ID[];
  verification: 'fixture-only' | 'human-reviewed' | 'not-verified';
  findings: readonly string[];
}

export interface ContinuityFinding {
  id: ID;
  sceneRef: RevisionRef;
  referenceKind:
    | 'visual-style-bible'
    | 'series-canon'
    | 'previous-scene'
    | 'brand-policy'
    | 'approved-script'
    | 'caption-template'
    | 'research-claim';
  canonicalRef: RevisionRef;
  severity: 'info' | 'warning' | 'blocking';
  summary: string;
  basisNote: string;
}

export type InterchangeFormat =
  'native-project' | 'opentimelineio' | 'aaf' | 'fcpxml' | 'rendered-master' | 'audio-stems';

export interface InterchangeFinding {
  featureId: ID;
  featureLabel: string;
  support: 'preserved' | 'transformed' | 'requires-bake' | 'lost' | 'unknown';
  message: string;
  recommendedAlternative: string;
  verification: 'fixture-only' | 'not-verified';
}

export interface CreativeHandoffManifest {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  projectId: ID;
  workPackageRef?: RevisionRef;
  deliverableRef?: RevisionRef;
  scriptRefs: readonly RevisionRef[];
  sceneRefs: readonly RevisionRef[];
  shotRefs: readonly RevisionRef[];
  assetRefs: readonly AssetVersionRef[];
  workflowRefs: readonly RevisionRef[];
  temporalBindingIds: readonly ID[];
  requiredCapabilityIds: readonly ID[];
  targetProviderId?: ID;
  targetDocumentBindingId?: ID;
  reviewReceiptRefs: readonly ID[];
  authorizationRefs: readonly ID[];
  limitations: readonly string[];
  blockingReasons: readonly string[];
  simulation: true;
}

export interface LibraryRegistrationRequest {
  id: ID;
  workspaceId: ID;
  projectId: ID;
  candidateArtifactId: ID;
  authorizationId: ID;
  proposedAssetName: string;
  mediaType: StudioArtifactCandidate['mediaType'];
  sourceDocumentRevisionRef: RevisionRef;
  status: 'requested' | 'simulated-registered' | 'blocked';
  registeredAssetRef?: AssetVersionRef;
  blockingReasons: readonly string[];
  simulation: true;
}

export type StudioFocusMode =
  'standard' | 'cinema' | 'production' | 'review' | 'technical' | 'learning';

export type MockAdapterScenario =
  | 'normal'
  | 'missing-installation'
  | 'unsupported-capability'
  | 'invalid-permissions'
  | 'stale-revision'
  | 'ownership-conflict'
  | 'failed-command'
  | 'partial-batch'
  | 'lost-acknowledgment'
  | 'offline-media-export';

export interface MockCreativeProviderAdapter {
  readonly providerId: ID;
  readonly simulation: true;
  detectFixture(): Promise<ProviderInstallation>;
  connectFixture(sessionId: ID): Promise<CreativeSession>;
  getCapabilities(sessionId: ID): Promise<CapabilitySnapshot>;
  inspectDocument(sessionId: ID, documentBindingId: ID): Promise<DocumentSnapshot>;
  executeFixture(command: CreativeCommand): Promise<CommandReceipt>;
  disconnectFixture(sessionId: ID): Promise<CreativeSession>;
}

export interface StudioSkillPassport {
  requestedId: ID;
  registryId: ID;
  name: string;
  revisionLabel: string;
  lifecycleStage: string;
  description: string;
  scriptCount: number;
  findingCount: number;
  qualityScore: number;
  sampleScripts: readonly string[];
  inputSchemaLabel: string;
  outputSchemaLabel: string;
  requiredCapabilities: readonly ID[];
  requiredPermissions: readonly ID[];
  compatibleProviderIds: readonly ID[];
  registryStatus: 'prototype' | 'verified' | 'needs-repair' | 'unknown';
  verificationState: 'not-verified';
}

export const FUTURE_CIB_GATES: readonly {
  gateId: string;
  title: string;
  scope: string;
  status: 'deferred-documentation-only';
}[] = [
  {
    gateId: 'CIB-00',
    title: 'Technical Feasibility',
    scope: 'Verify FilmCraft control surface on pinned version and desktop OS.',
    status: 'deferred-documentation-only',
  },
  {
    gateId: 'CIB-01',
    title: 'Read-Only Bridge',
    scope: 'Verify read-only provider connection, command discovery, and snapshot inspection.',
    status: 'deferred-documentation-only',
  },
  {
    gateId: 'CIB-02',
    title: 'Asset & Document Binding',
    scope: 'Verify stable Library asset references and non-destructive native document binding.',
    status: 'deferred-documentation-only',
  },
  {
    gateId: 'CIB-03',
    title: 'Controlled Editing on Disposable Copies',
    scope: 'Verify validated edit commands, CAS/locking guards, and receipts on disposable copies.',
    status: 'deferred-documentation-only',
  },
  {
    gateId: 'CIB-04',
    title: 'Studio Hub & Creative Coach Live Wiring',
    scope: 'Connect Studio Hub UI and Creative Coach guidance to CIB-verified capabilities.',
    status: 'deferred-documentation-only',
  },
  {
    gateId: 'CIB-05',
    title: 'Production Handoff, Interchange & Crash Recovery',
    scope: 'Verify output QC, Library registration, OTIO/AAF/FCPXML loss handling, and recovery.',
    status: 'deferred-documentation-only',
  },
] as const;
