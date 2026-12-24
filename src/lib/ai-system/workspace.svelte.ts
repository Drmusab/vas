// Reactive Svelte 5 Control-Plane State & Vertical Slice Simulator for VAS — AI System V20.
// Uses $state and $derived discipline; never erases approved revisions or governance events on Undo/Redo.

import { registrySnapshot } from './registry.generated.ts';
import { productionSession, type ProductionSession } from '../integration/session';
import { untrack } from 'svelte';
import {
  ContextLifetimeRegistry,
  memoryContextStorage,
  purgeContextDraftHistory,
  type ContextStorage,
  type EphemeralContextMeta,
} from './context-memory-v24-engine.ts';
import { permitsSceneOperation, sceneOperation } from './scene-operation.ts';
import {
  applyRunEvent,
  buildContextPacket,
  calculateAvailableBudget,
  calculateCapabilityBlastRadius,
  calculateTraceWallClockMs,
  compareAgentRevisions,
  compareEvaluationResults,
  computeOperationFingerprint,
  detectCapabilityCollisions,
  evaluateAgentEligibility,
  evaluateCancellationOutcome,
  evaluateCertification,
  evaluateMandatoryReleaseGates,
  evaluatePermissionPolicy,
  evaluateRollbackEligibility,
  evaluateStopConditions,
  projectCapabilityRows,
  reconcileExternalJob,
  replayRunWithFixtures,
  resolveAgentDependencies,
  routeModelRequest,
  selectCouncilPattern,
  validateDelegation,
  validateDomainCommand,
  validateApprovalBinding,
  validateBudgetReservation,
  reconcileReservation,
  validateExecutionGrant,
  validateInvocationContract,
  validateRetryEligibility,
  assessAgentOverlap,
  assessBindingEligibility,
  assessConsumerImpact,
  assessModelPolicyCompatibility,
  assessReadiness,
  assessReplacementEligibility,
  assessRequiredCapabilityCoverage,
  buildAgentCapabilityMatrix,
  compareAgentRevisionsV21,
  composeMinimalCouncil,
  createAgentDraft,
  deriveAgentRelationships,
  deriveCreationState,
  detectBoundaryCollisions,
  detectCapabilityGaps,
  detectConfigurationConflicts,
  evaluateAgentManagementPermission,
  planAgentRetirement,
  resolveAgentAvailability,
  resolveAgentRevisionState,
  resolveCapabilityBindings,
  resolveContextRequirements,
  resolveEffectiveAuthority,
  sanitizeManifestExport,
  validateAgentManifest,
  validateHandoff,
  validateMigrationProposal,
  assessRetrySafety,
  buildProgressiveLoadingPreview,
  buildReferenceOnlyPackProposal,
  compareCapabilityRevisions,
  deriveCapabilityOrthogonalPosture,
  deriveDependencyImpact,
  detectCanonicalNameCollision,
  detectMandatoryDependencyCycles,
  detectSchemaDrift,
  evaluateApplicableEvidenceChecks,
  evaluateFindingApplicability,
  inspectCapabilityConsumerImpact,
  inspectProvenance,
  lintSkillInstructions,
  normalizeSkillsMapSnapshot,
  resolveCapabilityAlias,
  resolveCapabilityAvailability,
  resolveCapabilityForTask,
  resolveCapabilityRevisionState,
  resolveCertificationStatus,
  resolvePinnedDependencies,
  resolveV22ExecutionKind,
  validateCapabilityMigrationProposal,
  validateDeclaredEffects,
  validateEntryPointRegistration,
  validateImportedManifest,
  validateInputFixture,
  validateOutputFixture,
  validateRequiredResources,
  assembleContextDraft,
  assessCheckpointContext,
  buildContextSnapshot,
  buildRetrievalDecisionLedger,
  buildRoleContextProjection,
  compareContextSnapshots,
  deriveRemovalImpact,
  detectStaleContext,
  evaluateMemoryValidity,
  evaluateScopeEligibility,
  inspectContextLineage,
  invalidateDependentPreviews,
  previewMemoryPromotion,
  proposeContextCompaction,
  resolveAsOfReference,
  resolveCanonicalSource,
  validateImportedContextFixture,
  validateInstructionAuthority,
  validateLifecycleTransition,
  assessEvaluationDebt,
  assessEvaluatorEligibility,
  assessHoldoutIndependence,
  assessIncidentReproduction,
  assessProtocolIntegrity,
  buildPairedCaseComparisons,
  buildReleaseEvidencePackage,
  calculateCalibrationMatrix,
  calculateExactMcNemar,
  calculateParetoFrontier,
  calculateTransitionMatrix,
  compareCandidateRevision,
  deriveBehavioralFingerprint,
  deriveMutationBlastRadius,
  detectDuplicateCases,
  detectEvaluatorDisagreement,
  evaluateQualificationScope,
  evaluateReleaseGates,
  evaluateRequirementCoverage,
  freezeDatasetRevision,
  inspectConsumerCompatibility,
  lockProtocolRevision,
  validateEvaluationCase,
  validateEvolutionCampaign,
  validateMutationBoundaries,
  validateResultComparability,
} from './engines.ts';
import {
  AGENTS_V21_SCENARIOS_A_TO_U,
  AI_SYSTEM_WORKSPACES,
  CONTEXT_MEMORY_V24_SCENARIOS,
  createAiSystemFixtureDataset,
  CTM_V24_EVAL_NOW_ISO,
  EVO_V26_EVAL_NOW_ISO,
  EVOLUTION_LAB_V26_SCENARIOS,
  FIXTURE_SCENARIOS_A_TO_V,
  SAMPLE_MALFORMED_SECRET_CONTEXT_IMPORT_JSON,
  SAMPLE_VALID_CONTEXT_IMPORT_JSON,
  SKILLS_TOOLS_V22_SCENARIOS,
  type AgentsV21ScenarioCode,
  type AiSystemWorkspaceDescriptor,
} from './fixtures.ts';
import { buildScopedExecutionProposal, buildScopedMemoryCandidate } from './scoped-context.ts';
import type {
  AgentAvailability,
  AgentCapabilityBinding,
  AgentConsumerBinding,
  AgentCreationMethod,
  AgentDefinition,
  AgentDnaLayerId,
  AgentFamilyId,
  AgentHandoff,
  AgentManagementAction,
  AgentMigrationProposal,
  AgentMission,
  AgentQuarantineRecord,
  AgentReleaseStatus,
  AgentRevision,
  AgentRevisionState,
  AgentRun,
  AgentsWorkbenchMode,
  AgentTaxonomyRole,
  ApprovalReceipt,
  ApprovalRequest,
  AuthorityMode,
  BudgetAccount,
  BudgetReservation,
  CapabilityMatrixDimension,
  CapabilityRequirement,
  ContextItem,
  ControlPlaneScopeMode,
  CouncilProfile,
  DomainCommandReceipt,
  DomainCommandRequest,
  EvaluationRun,
  ExecutionGrant,
  ExternalJobRecord,
  HumanOperatorRole,
  ManifestConflictMode,
  ManifestImportValidationResult,
  ModelRoutingRequest,
  OperationSnapshot,
  PolicyChangeProposal,
  ReadinessPurpose,
  ReleaseCandidate,
  ReplayMode,
  RunEvent,
  SkillLifecycleState,
  StagedArtifactRecord,
  TaskComplexityAssessmentInput,
  CapabilityAuditFinding,
  CapabilityAvailability,
  CapabilityCertification,
  CapabilityConsumerBinding,
  CapabilityDefinition,
  CapabilityInstructionDoc,
  CapabilityMigrationProposal,
  CapabilityMissionSpec,
  CapabilityOverlapAssessment,
  CapabilityPack,
  CapabilityReadinessPurpose,
  CapabilityResolutionTaskRequest,
  CapabilityRevision,
  CertificationStatus,
  FailureCode,
  ImportedCapabilityManifestValidation,
  OwnershipResolutionAction,
  SkillCreationMethod,
  SkillDnaSectionId,
  SkillsToolsWorkbenchMode,
  V22ExecutionKind,
  CanonicalSourceCatalogEntry,
  CompactionMethod,
  ContextBlock,
  ContextCacheRecord,
  ContextCheckpointRecord,
  ContextMemoryWorkbenchMode,
  ContextRequest,
  ContextSnapshot,
  CouncilProjectionRole,
  LogicalMemoryTier,
  MemoryConflictRecord,
  MemoryConflictResolutionAction,
  MemoryLifecycleDecision,
  MemoryLifecycleState,
  MemoryRecordKind,
  MemoryRemovalRequest,
  MemoryRevision,
  RetrievalCandidateFixture,
  SharedContextGrant,
  BlindPairwiseComparisonItem,
  CaseTransition,
  DatasetRevision,
  EvaluationCaseRevision,
  EvaluationModality,
  EvaluationOutcome,
  EvaluationProtocol,
  EvaluationResult,
  EvaluatorCalibration,
  EvaluatorDisagreementRecord,
  EvaluatorRevision,
  EvolutionCampaign,
  EvolutionLabWorkbenchMode,
  FailureGenomeRecord,
  HoldoutExposureRecord,
  MutationProposal,
  NegativeEvolutionMemoryRecord,
  RegressionFinding,
  SafetyChallengeCase,
} from './domain.ts';

export type VerticalSliceFailurePreset =
  | 'happy-path'
  | 'generation-denied'
  | 'budget-exhausted'
  | 'context-mismatch'
  | 'invalid-output'
  | 'registration-rejected'
  | 'stale-approval'
  | 'cancellation-unconfirmed'
  | 'unknown-external-outcome'
  | 'duplicate-registration-prevented';

export type VerticalSlicePhase =
  | '1-scene-selected'
  | '2-brief-and-routing-ready'
  | '3-awaiting-generation-approval'
  | '4-staged-and-reviewed'
  | '5-awaiting-registration-approval'
  | '6-registered-in-library'
  | 'halted-by-guard';

export interface VerticalSliceState {
  preset: VerticalSliceFailurePreset;
  phase: VerticalSlicePhase;
  sceneId: string;
  sceneRevision: string;
  selectedCapabilityId: string;
  selectedAgentId: string;
  selectedRouteId: string;
  generationApproved: boolean;
  stagedArtifactId: string | null;
  reviewVerdict: 'pending' | 'passed' | 'invalid-schema' | 'rejected';
  registrationApproved: boolean;
  canonicalLibraryRef: string | null;
  registrationIdempotencyKey: string;
  statusBanner: string;
  stepsLog: readonly string[];
}

const snapshotSkillStats = new Map(
  registrySnapshot.skills.map((s) => [
    s.id,
    { quality: s.quality, findingCount: s.findingCount, scriptCount: s.scriptCount },
  ]),
);

export function formatMicrosUsd(micros: number | null): string {
  if (micros === null) return 'Unknown cost';
  const dollars = micros / 1_000_000;
  if (Math.abs(dollars) >= 1) {
    return `$${dollars.toFixed(2)}`;
  }
  return `$${dollars.toFixed(3)}`;
}

class AiSystemWorkspaceStore {
  private dataset = createAiSystemFixtureDataset();

  // Global Header & Layout Controls
  workspaces = $state<AiSystemWorkspaceDescriptor[]>([...AI_SYSTEM_WORKSPACES]);
  workspaceId = $state<string>('VAS');
  scopedSession = $state(false);
  scopedProjectId = $state<string | null>(null);
  scopedProjectTitle = $state<string | null>(null);
  readOnly = $state(false);
  private scopedSeq = 1;
  private scopedEntityRevisions = new Map<string, string>();
  scopeMode = $state<ControlPlaneScopeMode>('workspace-operational');
  reportingPeriod = $state<'7d' | '28d' | '90d'>('28d');
  searchQuery = $state<string>('');
  focusMode = $state<boolean>(false);
  inspectorOpen = $state<boolean>(true);
  statusNotice = $state<string | null>(null);

  purgeDraftStacksForRequest(requestId: string): void {
    this.ctmDraftUndoStack = purgeContextDraftHistory(this.ctmDraftUndoStack, requestId);
    this.ctmDraftRedoStack = purgeContextDraftHistory(this.ctmDraftRedoStack, requestId);
  }

  retireContext(meta: EphemeralContextMeta) {
    if (meta.requestId) this.purgeDraftStacksForRequest(meta.requestId);
    const purgeBlocks = (blocks: ContextBlock[]) =>
      blocks.map((block) =>
        block.payloadRef === meta.contextId
          ? { ...block, includedByUser: false, sanitizedExcerpt: null }
          : block,
      );
    this.ctmDraftUndoStack = this.ctmDraftUndoStack.map((entry) => ({
      ...entry,
      blocks: purgeBlocks(entry.blocks),
    }));
    this.ctmDraftRedoStack = this.ctmDraftRedoStack.map((entry) => ({
      ...entry,
      blocks: purgeBlocks(entry.blocks),
    }));
    this.v24ContextBlocksByRequestId = Object.fromEntries(
      Object.entries(this.v24ContextBlocksByRequestId).map(([id, blocks]) => [
        id,
        purgeBlocks(blocks),
      ]),
    );
  }
  // Canonical Session Repositories
  agents = $state(this.dataset.agents.slice());
  agentRevisions = $state<AgentRevision[]>(this.dataset.agentRevisions.slice());
  capabilityIdentities = $state(this.dataset.capabilityIdentities.slice());
  capabilityRevisions = $state(this.dataset.capabilityRevisions.slice());
  certificationReceipts = $state(this.dataset.certificationReceipts.slice());
  models = $state(this.dataset.models.slice());
  pricingFixtures = $state(this.dataset.pricingFixtures.slice());
  providers = $state(this.dataset.providers.slice());
  modelRoutes = $state(this.dataset.modelRoutes.slice());
  contextItems = $state(this.dataset.contextItems.slice());
  operationSnapshots = $state<OperationSnapshot[]>(this.dataset.operationSnapshots.slice());
  approvalRequests = $state<ApprovalRequest[]>(this.dataset.approvalRequests.slice());
  approvalReceipts = $state<ApprovalReceipt[]>(this.dataset.approvalReceipts.slice());
  executionGrants = $state<ExecutionGrant[]>(this.dataset.executionGrants.slice());
  domainCommands = $state<DomainCommandRequest[]>(this.dataset.domainCommands.slice());
  domainReceipts = $state<DomainCommandReceipt[]>(this.dataset.domainReceipts.slice());
  budgetAccounts = $state<BudgetAccount[]>(this.dataset.budgetAccounts.slice());
  budgetReservations = $state<BudgetReservation[]>(this.dataset.budgetReservations.slice());
  councilBlackboards = $state(this.dataset.councilBlackboards.slice());
  councilSessions = $state(this.dataset.councilSessions.slice());
  runs = $state<AgentRun[]>(this.dataset.runs.slice());
  externalJobs = $state<ExternalJobRecord[]>(this.dataset.externalJobs.slice());
  runEvents = $state<RunEvent[]>(this.dataset.runEvents.slice());
  executionSpans = $state(this.dataset.executionSpans.slice());
  stagedArtifacts = $state<StagedArtifactRecord[]>(this.dataset.stagedArtifacts.slice());
  decisionProvenance = $state(this.dataset.decisionProvenance.slice());
  evaluationRuns = $state(this.dataset.evaluationRuns.slice());
  releaseCandidates = $state<ReleaseCandidate[]>(this.dataset.releaseCandidates.slice());
  shadowComparisons = $state(this.dataset.shadowComparisons.slice());
  quarantines = $state<AgentQuarantineRecord[]>(this.dataset.quarantines.slice());

  // Reconciled Agents V21 Canonical Repositories (Single Logical Source of Truth — Section 41)
  agentMissions = $state<AgentMission[]>(this.dataset.missions.slice());
  agentCapabilityBindings = $state<AgentCapabilityBinding[]>(
    this.dataset.capabilityBindings.slice(),
  );
  agentConsumerBindings = $state<AgentConsumerBinding[]>(this.dataset.consumerBindings.slice());
  councilProfiles = $state<CouncilProfile[]>(this.dataset.councilProfiles.slice());
  agentHandoffs = $state<AgentHandoff[]>(this.dataset.handoffs.slice());
  migrationProposals = $state<AgentMigrationProposal[]>(this.dataset.migrationProposals.slice());
  policyProposals = $state<PolicyChangeProposal[]>(this.dataset.policyProposals.slice());

  // Reconciled Skills & Tools V22 Canonical Repositories (Single Logical Source of Truth — Section 27)
  capabilityMissions = $state<CapabilityMissionSpec[]>(
    this.dataset.v22Capabilities.missions.slice(),
  );
  capabilityInstructionDocs = $state<CapabilityInstructionDoc[]>(
    this.dataset.v22Capabilities.instructionDocs.slice(),
  );
  packageResources = $state(this.dataset.v22Capabilities.packageResources.slice());
  registeredEntryPoints = $state(this.dataset.v22Capabilities.entryPoints.slice());
  runtimeRequirements = $state(this.dataset.v22Capabilities.runtimeRequirements.slice());
  capabilityModelRequirements = $state(this.dataset.v22Capabilities.modelRequirements.slice());
  capabilityContractSchemas = $state(this.dataset.v22Capabilities.contractSchemas.slice());
  capabilityFailureContracts = $state(this.dataset.v22Capabilities.failureContracts.slice());
  sandboxFixtures = $state(this.dataset.v22Capabilities.sandboxFixtures.slice());
  capabilityEffectProfiles = $state(this.dataset.v22Capabilities.effectProfiles.slice());
  toolRetryPolicies = $state(this.dataset.v22Capabilities.retryPolicies.slice());
  toolOperations = $state(this.dataset.v22Capabilities.toolOperations.slice());
  v22Certifications = $state<CapabilityCertification[]>(
    this.dataset.v22Capabilities.certifications.slice(),
  );
  certificationEvidenceLedger = $state(
    this.dataset.v22Capabilities.certificationEvidenceLedger.slice(),
  );
  capabilityProvenanceRecords = $state(this.dataset.v22Capabilities.provenanceRecords.slice());
  capabilityDependencies = $state(this.dataset.v22Capabilities.dependencies.slice());
  capabilityAliases = $state(this.dataset.v22Capabilities.aliases.slice());
  capabilityOverlapAssessments = $state<CapabilityOverlapAssessment[]>(
    this.dataset.v22Capabilities.overlapAssessments.slice(),
  );
  capabilityAuditFindings = $state<CapabilityAuditFinding[]>(
    this.dataset.v22Capabilities.auditFindings.slice(),
  );
  capabilityPacks = $state<CapabilityPack[]>(this.dataset.v22Capabilities.capabilityPacks.slice());
  capabilityConsumerBindings = $state<CapabilityConsumerBinding[]>(
    this.dataset.v22Capabilities.capabilityConsumerBindings.slice(),
  );
  capabilityMigrationProposals = $state<CapabilityMigrationProposal[]>(
    this.dataset.v22Capabilities.capabilityMigrationProposals.slice(),
  );
  readonly normalizedSkillsMapAtlas = normalizeSkillsMapSnapshot(registrySnapshot);
  readonly skillsV22Scenarios = SKILLS_TOOLS_V22_SCENARIOS;
  readonly resolutionPresets = this.dataset.v22Capabilities.resolutionPresets;
  readonly sampleValidSkillManifestJson = this.dataset.v22Capabilities.sampleValidSkillManifestJson;
  readonly sampleUntrustedGrantManifestJson =
    this.dataset.v22Capabilities.sampleUntrustedGrantManifestJson;
  readonly sampleTraversalManifestJson = this.dataset.v22Capabilities.sampleTraversalManifestJson;
  readonly sampleSecretManifestJson = this.dataset.v22Capabilities.sampleSecretManifestJson;

  // Reconciled Context & Memory V24 Canonical Repositories (Single Logical Source of Truth — Section 28)
  v24CatalogEntries = $state<CanonicalSourceCatalogEntry[]>(
    this.dataset.v24ContextMemory.catalogEntries.slice(),
  );
  v24ContextRequests = $state<ContextRequest[]>(
    this.dataset.v24ContextMemory.contextRequests.map((r) => ({ ...r })),
  );
  v24ContextBlocksByRequestId = $state<Record<string, ContextBlock[]>>(
    Object.fromEntries(
      Object.entries(this.dataset.v24ContextMemory.contextBlocksByRequestId).map(([k, list]) => [
        k,
        list.map((b) => ({ ...b })),
      ]),
    ),
  );
  v24RetrievalCandidatesByRequestId = $state<Record<string, RetrievalCandidateFixture[]>>(
    Object.fromEntries(
      Object.entries(this.dataset.v24ContextMemory.retrievalCandidatesByRequestId).map(
        ([k, list]) => [k, list.map((c) => ({ ...c }))],
      ),
    ),
  );
  v24Memories = $state<MemoryRevision[]>(
    this.dataset.v24ContextMemory.memories.map((m) => ({ ...m })),
  );
  v24LifecycleDecisions = $state<MemoryLifecycleDecision[]>(
    this.dataset.v24ContextMemory.lifecycleDecisions.slice(),
  );
  v24MemoryConflicts = $state<MemoryConflictRecord[]>(
    this.dataset.v24ContextMemory.memoryConflicts.map((c) => ({ ...c })),
  );
  v24SharedGrants = $state<SharedContextGrant[]>(
    this.dataset.v24ContextMemory.sharedGrants.map((g) => ({ ...g })),
  );
  v24Snapshots = $state<ContextSnapshot[]>(
    this.dataset.v24ContextMemory.snapshots.map((s) => ({ ...s })),
  );
  v24Caches = $state<ContextCacheRecord[]>(
    this.dataset.v24ContextMemory.caches.map((c) => ({ ...c })),
  );
  v24Checkpoints = $state<ContextCheckpointRecord[]>(
    this.dataset.v24ContextMemory.checkpoints.map((c) => ({ ...c })),
  );
  v24RemovalRequests = $state<MemoryRemovalRequest[]>(
    this.dataset.v24ContextMemory.removalRequests.slice(),
  );

  readonly v24SourceOwners = this.dataset.v24ContextMemory.sourceOwners;
  readonly v24TaskRequirements = this.dataset.v24ContextMemory.taskRequirements;
  readonly v24BudgetProfiles = this.dataset.v24ContextMemory.budgetProfiles;
  readonly v24EvaluationMetrics = this.dataset.v24ContextMemory.evaluationMetrics;
  readonly contextMemoryV24Scenarios = CONTEXT_MEMORY_V24_SCENARIOS;
  readonly sampleValidContextImportJson = SAMPLE_VALID_CONTEXT_IMPORT_JSON;
  readonly sampleMalformedSecretContextImportJson = SAMPLE_MALFORMED_SECRET_CONTEXT_IMPORT_JSON;
  readonly memoryOrchestrationSkills = registrySnapshot.skills.filter(
    (s) => s.lifecycleStage === 'Memory Orchestration',
  );

  // Context & Memory V24 Transient Workbench UI State (Separated from Canonical Domain Models — Section 28)
  contextMemoryMode = $state<ContextMemoryWorkbenchMode>('composer');
  ctmLeftDrawerOpen = $state<boolean>(false);
  ctmRightDrawerOpen = $state<boolean>(false);
  ctmBottomDockOpen = $state<boolean>(true);
  ctmBottomDockTab = $state<
    'vertical-slice' | 'retrieval-ledger' | 'time-machine' | 'context-diff' | 'digital-twin'
  >('vertical-slice');
  ctmSelectedScenarioCode = $state<string>('CTM-21');
  ctmLocalSearch = $state<string>('');
  ctmMemoryScopeFilter = $state<string>('all');
  ctmMemoryKindFilter = $state<MemoryRecordKind | 'all'>('all');
  ctmMemoryTierFilter = $state<LogicalMemoryTier | 'all'>('all');
  ctmOwnerFilter = $state<string>('all');
  ctmSelectedBlockId = $state<string>('blk-brief-v7-vas');
  ctmSelectedMemoryId = $state<string>('memrev-cand-sc04-vas-r1');
  ctmCandidateDestinationHint = $state<
    | 'operational'
    | 'creative-lesson'
    | 'research-claim'
    | 'production-requirement'
    | 'agent-instruction-change'
    | 'schedule-commitment'
  >('operational');
  ctmSelectedBudgetProfileId = $state<string>('bprof-ctx042-8k');
  ctmCompactionMethod = $state<CompactionMethod>('selective-source-excerpts');
  ctmTimeMachineRevision = $state<'v5' | 'v6' | 'v7' | 'v8' | 'v99-missing'>('v7');
  ctmAsOfValidAt = $state<string>('2026-12-10T14:00:00Z');
  ctmAsOfKnownAt = $state<string>('2026-12-10T14:00:00Z');
  ctmDiffLeftSnapshotId = $state<string>('SNAP-CTX-042-VAS-R0');
  ctmDiffRightSnapshotId = $state<string>('SNAP-CTX-042-VAS-R1');
  ctmOmitMandatoryCriticEvidenceSim = $state<boolean>(false);
  ctmSimulateMissingSource = $state<boolean>(false);
  ctmSelectedCheckpointId = $state<string>('CHK-RUN041-RECOVERABLE-VAS');
  ctmImportFixtureJson = $state<string>(SAMPLE_VALID_CONTEXT_IMPORT_JSON);
  ctmLastImportValidation = $state<{
    readonly valid: boolean;
    readonly packetId: string | null;
    readonly errors: readonly string[];
  } | null>(null);

  // Draft-Only Undo/Redo Stack for Context & Memory V24 (NEVER restores forgotten/revoked memories!)
  ctmDraftUndoStack = $state<
    Array<{
      requestId: string;
      blocks: ContextBlock[];
      budgetProfileId: string;
      destinationRef: ContextRequest['destinationRef'];
    }>
  >([]);
  ctmDraftRedoStack = $state<
    Array<{
      requestId: string;
      blocks: ContextBlock[];
      budgetProfileId: string;
      destinationRef: ContextRequest['destinationRef'];
    }>
  >([]);

  // Section 30 27-Step End-to-End Vertical Slice State
  ctmV24SliceStep = $state<number>(1);
  ctmV24SliceLog = $state<readonly string[]>([
    '[Step 1/27] Active task selected: Generated media review (Scene 04 · AST-042@r3 · Packet CTX-042 · Run RUN-041).',
  ]);

  // Reconciled Evolution Lab V26 Canonical Repositories (Single Logical Source of Truth — Section 32)
  v26Campaigns = $state<EvolutionCampaign[]>(
    this.dataset.v26EvolutionLab.campaigns.map((c) => ({ ...c })),
  );
  v26Datasets = $state<DatasetRevision[]>(
    this.dataset.v26EvolutionLab.datasets.map((d) => ({ ...d })),
  );
  v26Cases = $state<EvaluationCaseRevision[]>(
    this.dataset.v26EvolutionLab.cases.map((c) => ({ ...c })),
  );
  v26Evaluators = $state<EvaluatorRevision[]>(
    this.dataset.v26EvolutionLab.evaluators.map((e) => ({ ...e })),
  );
  v26Calibrations = $state<EvaluatorCalibration[]>(
    this.dataset.v26EvolutionLab.calibrations.map((c) => ({ ...c })),
  );
  v26Disagreements = $state<EvaluatorDisagreementRecord[]>(
    this.dataset.v26EvolutionLab.disagreements.map((d) => ({ ...d })),
  );
  v26Protocols = $state<EvaluationProtocol[]>(
    this.dataset.v26EvolutionLab.protocols.map((p) => ({ ...p })),
  );
  v26Mutations = $state<MutationProposal[]>(
    this.dataset.v26EvolutionLab.mutations.map((m) => ({ ...m })),
  );
  v26BaselineResults = $state<EvaluationResult[]>(
    this.dataset.v26EvolutionLab.baselineResults.map((r) => ({ ...r })),
  );
  v26CandidateBResults = $state<EvaluationResult[]>(
    this.dataset.v26EvolutionLab.candidateBResults.map((r) => ({ ...r })),
  );
  v26CandidateCResults = $state<EvaluationResult[]>(
    this.dataset.v26EvolutionLab.candidateCResults.map((r) => ({ ...r })),
  );
  v26RegressionsCandidateB = $state<RegressionFinding[]>(
    this.dataset.v26EvolutionLab.regressionsCandidateB.map((r) => ({ ...r })),
  );
  v26HoldoutExposures = $state<HoldoutExposureRecord[]>(
    this.dataset.v26EvolutionLab.holdoutExposures.map((h) => ({ ...h })),
  );
  v26FailureGenomes = $state<FailureGenomeRecord[]>(
    this.dataset.v26EvolutionLab.failureGenomes.map((f) => ({ ...f })),
  );
  v26SafetyChallenges = $state<SafetyChallengeCase[]>(
    this.dataset.v26EvolutionLab.safetyChallenges.map((s) => ({ ...s })),
  );
  v26BlindComparisons = $state<BlindPairwiseComparisonItem[]>(
    this.dataset.v26EvolutionLab.blindComparisons.map((b) => ({ ...b })),
  );
  v26NegativeMemory = $state<NegativeEvolutionMemoryRecord[]>(
    this.dataset.v26EvolutionLab.negativeMemory.map((n) => ({ ...n })),
  );

  readonly v26SkillsMapCandidates = this.dataset.v26EvolutionLab.skillsMapCandidates;
  readonly v26CapabilityRequirements = this.dataset.v26EvolutionLab.capabilityRequirements;
  readonly v26QualificationScopes = this.dataset.v26EvolutionLab.qualificationScopes;
  readonly v26ContextComparisons = this.dataset.v26EvolutionLab.contextComparisons;
  readonly v26ModelCandidates = this.dataset.v26EvolutionLab.modelCandidates;
  readonly v26CouncilAblations = this.dataset.v26EvolutionLab.councilAblations;
  readonly v26Attributions = this.dataset.v26EvolutionLab.attributions;
  readonly v26MetamorphicCases = this.dataset.v26EvolutionLab.metamorphicCases;
  readonly v26LineageNodes = this.dataset.v26EvolutionLab.lineageNodes;
  readonly v26ReproducibilityManifest = this.dataset.v26EvolutionLab.reproducibilityManifest;
  readonly v26DomainQualificationMatrix = this.dataset.v26EvolutionLab.domainQualificationMatrix;
  readonly v26EvaluationDebt = this.dataset.v26EvolutionLab.evaluationDebt;
  readonly v26CanaryRollbackPlan = this.dataset.v26EvolutionLab.canaryRollbackPlan;
  readonly evolutionLabV26Scenarios = EVOLUTION_LAB_V26_SCENARIOS;

  // Evolution Lab V26 Transient Workbench UI State (Strictly Separated from Canonical Domain Models)
  evolutionLabMode = $state<EvolutionLabWorkbenchMode>('arena');
  evoLeftDrawerOpen = $state<boolean>(false);
  evoRightDrawerOpen = $state<boolean>(false);
  evoBottomDockOpen = $state<boolean>(true);
  evoBottomDockTab = $state<
    | 'vertical-slice'
    | 'instruction-diff'
    | 'safety-challenges'
    | 'failure-to-test'
    | 'v20-quarantine-rollback'
  >('vertical-slice');
  evoSelectedScenarioCode = $state<string>('EVO-EC-20');
  evoSelectedCampaignId = $state<string>('EVO-024');
  evoActiveChallengerRef = $state<'caprev-gmr-v14-cand-b' | 'caprev-gmr-v14-cand-c-safe'>(
    'caprev-gmr-v14-cand-b',
  );
  evoSelectedDatasetId = $state<string>('dsrev-ds014-v3');
  evoSelectedCaseId = $state<string>('caserev-gmr-001-r1');
  evoSelectedEvaluatorId = $state<string>('evalrev-judge-disposition-v1');
  evoSelectedCalibrationId = $state<string>('CAL-JUDGE-GMR-01');
  evoSelectedMutationId = $state<string>('MUT-008');
  evoCaseTransitionFilter = $state<CaseTransition | 'all' | 'critical-only'>('all');
  evoLocalSearch = $state<string>('');
  evoRequestedDomain = $state<string>('Documentary production');
  evoRequestedModality = $state<EvaluationModality>('image');
  evoHumanEvidenceReviewSignOffId = $state<string | null>(null);
  evoSimulateRollbackMissing = $state<boolean>(false);
  evoSimulatePracticalThresholdHigh = $state<boolean>(false);
  evoLastGuardBlockMessage = $state<string | null>(null);

  // Draft-Only Undo/Redo Stack for Evolution Lab V26 (NEVER rewrites frozen datasets, locked protocols, historical results, or holdout exposures!)
  evoDraftUndoStack = $state<
    Array<{
      campaignId: string;
      campaignHypothesis: string;
      mutationId: string;
      mutationHypothesis: string;
    }>
  >([]);
  evoDraftRedoStack = $state<
    Array<{
      campaignId: string;
      campaignHypothesis: string;
      mutationId: string;
      mutationHypothesis: string;
    }>
  >([]);

  // Section 33.3 23-Step End-to-End Vertical Slice State
  evoV26SliceStep = $state<number>(1);
  evoV26SliceLog = $state<readonly string[]>([
    '[Step 1/23] Selected canonical capability generated-media-review-skill in Campaign EVO-024 (Baseline Revision A vs Candidate Revision B · MUT-008).',
  ]);

  // Readonly Static Catalogs
  readonly skillsMapSummary = this.dataset.skillsMapSummary;
  readonly instructions = this.dataset.instructions;
  readonly schemas = this.dataset.schemas;
  readonly modelPolicies = this.dataset.modelPolicies;
  readonly contextPolicies = this.dataset.contextPolicies;
  readonly memoryPolicies = this.dataset.memoryPolicies;
  readonly permissionPolicies = this.dataset.permissionPolicies;
  readonly runPolicies = this.dataset.runPolicies;
  readonly operationContracts = this.dataset.operationContracts;
  readonly promptInjectionScenarios = this.dataset.promptInjectionScenarios;
  readonly digitalTwinScenarios = this.dataset.digitalTwinScenarios;
  readonly fixtureScenarios = FIXTURE_SCENARIOS_A_TO_V;
  readonly agentsV21Scenarios = AGENTS_V21_SCENARIOS_A_TO_U;
  readonly roleBlueprints = this.dataset.roleBlueprints;
  readonly activationRules = this.dataset.activationRules;
  readonly delegationPolicies = this.dataset.delegationPolicies;
  readonly instructionProfiles = this.dataset.instructionProfiles;
  readonly contractSpecifications = this.dataset.contractSpecifications;
  readonly mediaAuthenticityGapRequirements = this.dataset.mediaAuthenticityGapRequirements;
  readonly sampleValidImportManifestJson = this.dataset.sampleValidImportManifestJson;
  readonly sampleUntrustedPrivilegeManifestJson = this.dataset.sampleUntrustedPrivilegeManifestJson;
  readonly sampleSecretRejectedManifestJson = this.dataset.sampleSecretRejectedManifestJson;

  // Workbench Selection & Filter States
  selectedAgentId = $state<string>('AGT-014');
  selectedAgentRevisionId = $state<string>('agt-014-rev-v12');
  agentRoleFilter = $state<AgentTaxonomyRole | 'all'>('all');
  agentStatusFilter = $state<AgentReleaseStatus | 'all'>('all');

  // Agents V21 Transient Workbench UI State (Strictly Separate from Domain Repositories — Section 41)
  agentsWorkbenchMode = $state<AgentsWorkbenchMode>('architect');
  agentsRegistryView = $state<'list' | 'grid'>('list');
  agentsLeftDrawerOpen = $state<boolean>(false);
  agentsRightDrawerOpen = $state<boolean>(false);
  agentsBottomDockOpen = $state<boolean>(true);
  agentsBottomDockTab = $state<
    'vertical-slice' | 'revisions' | 'readiness' | 'migration' | 'manifest'
  >('vertical-slice');
  expandedDnaLayer = $state<AgentDnaLayerId>('mission');
  operatorRole = $state<HumanOperatorRole>('agent-engineer');

  agentFamilyFilter = $state<AgentFamilyId | 'all'>('all');
  agentRevisionStateFilter = $state<AgentRevisionState | 'all'>('all');
  agentAvailabilityFilter = $state<AgentAvailability | 'all'>('all');
  agentCapabilityFilter = $state<string>('all');
  agentConsumerFilter = $state<string>('all');
  agentDepHealthFilter = $state<string>('all');
  agentSortBy = $state<'name' | 'revision' | 'review-state'>('name');
  agentsLocalSearch = $state<string>('');

  readinessPurpose = $state<ReadinessPurpose>('release');
  compareBaselineRevisionId = $state<string>('agt-014-rev-v12');
  compareCandidateRevisionId = $state<string>('agt-014-rev-v13');
  overlapPartnerAgentId = $state<string>('AGT-017');
  selectedCouncilProfileId = $state<string>('CP-MEDIA-REVIEW');
  councilPreviewIndependentCritique = $state<boolean>(false);
  councilPreviewCrossDomain = $state<boolean>(false);
  councilPreviewStrictModelDiversity = $state<boolean>(false);
  selectedHandoffId = $state<string>('HND-901-VALID');
  retirementTargetAvailability = $state<'deprecated' | 'quarantined' | 'retired'>('deprecated');
  selectedMatrixCellKey = $state<string | null>(null);

  // Agent Creation Studio Transient State (Section 14)
  creationStudioOpen = $state<boolean>(false);
  creationMethod = $state<AgentCreationMethod>('role-blueprint');
  selectedBlueprintId = $state<string>('rbp-media-reviewer');
  creationDraftName = $state<string>('Dialogue Continuity Reviewer');
  creationDraftFamily = $state<AgentFamilyId>('critic-assurance');
  creationDraftPurpose = $state<string>(
    'Assess dialogue timing and transcript alignment against approved Script scenes.',
  );
  creationDraftResponsibility = $state<string>(
    'Compare staged dialogue clips against approved Script beat timings.',
  );
  creationDraftNonGoal = $state<string>(
    'Do not overwrite canonical Script revisions or publish content.',
  );
  creationDraftCapabilityIds = $state<string[]>([
    'generated-media-review-skill',
    'tool-brief-schema-check',
  ]);
  creationAiPrompt = $state<string>(
    'Need an agent that checks staged voiceover clips against approved scene scripts without modifying canonical assets.',
  );

  // Manifest Exchange Transient State (Section 38)
  manifestModalOpen = $state<boolean>(false);
  manifestInputJson = $state<string>(this.dataset.sampleValidImportManifestJson);
  manifestConflictMode = $state<ManifestConflictMode>('create-new-draft-identity');
  lastManifestValidation = $state<ManifestImportValidationResult | null>(null);
  exportedManifestJson = $state<string | null>(null);

  // Section 43 End-to-End AGT-014 Vertical Slice State
  agt014SliceStage = $state<1 | 2 | 3 | 4 | 5 | 6>(1);
  agt014SliceDraftRevisionId = $state<string | null>(null);
  agt014SliceLog = $state<readonly string[]>([
    '[Stage 1/6] Selected AGT-014 v1.2 (Released). Resolved 5 canonical capability bindings, MediaReviewRequest/MediaReviewReport contracts, and 9-row Authority Envelope.',
  ]);

  // Draft Undo/Redo (strictly for editable draft revisions, never approved revisions or audit events!)
  draftMissionHistory = $state<string[]>([]);
  draftMissionRedo = $state<string[]>([]);
  draftSnapshotHistory = $state<
    Array<{
      revisionId: string;
      missionText: string;
      missionRecord: AgentMission;
      bindings: readonly AgentCapabilityBinding[];
    }>
  >([]);
  draftSnapshotRedo = $state<
    Array<{
      revisionId: string;
      missionText: string;
      missionRecord: AgentMission;
      bindings: readonly AgentCapabilityBinding[];
    }>
  >([]);

  selectedCapabilityId = $state<string>('generated-media-review-skill');
  selectedCapabilityRevisionId = $state<string>('caprev-generated-media-review-v13');
  capabilityKindFilter = $state<'all' | 'skill' | 'tool'>('all');
  capabilityLifecycleFilter = $state<SkillLifecycleState | 'all'>('all');
  capabilityStageFilter = $state<string>('all');
  capabilityPage = $state<number>(1);

  // Skills & Tools V22 Transient Workbench UI State (Strictly Separate from Domain Repositories — Section 27)
  skillsWorkbenchMode = $state<SkillsToolsWorkbenchMode>('engineering');
  skillsLeftDrawerOpen = $state<boolean>(false);
  skillsRightDrawerOpen = $state<boolean>(false);
  skillsBottomDockOpen = $state<boolean>(true);
  skillsBottomDockTab = $state<'vertical-slice' | 'passport' | 'genome-diff' | 'packs'>(
    'vertical-slice',
  );
  atlasMetricMode = $state<'skills' | 'scripts' | 'findings'>('skills');
  capabilityLocalSearch = $state<string>('');
  capabilityExecKindFilter = $state<V22ExecutionKind | 'all'>('all');
  capabilityCertFilter = $state<CertificationStatus | 'all'>('all');
  capabilityAvailabilityFilter = $state<CapabilityAvailability | 'all'>('all');
  capabilitySideEffectFilter = $state<string>('all');
  capabilityConsumerModuleFilter = $state<string>('all');
  capabilitySortBy = $state<'curated-first' | 'name' | 'stage' | 'findings'>('curated-first');
  aliasLookupQuery = $state<string>('generated-media-review');

  activeDnaSection = $state<SkillDnaSectionId>('mission-boundaries');
  selectedResourceId = $state<string>('res-gmr-skill-md');
  resourceTreeSearch = $state<string>('');
  expandedPackageDirs = $state<Record<string, boolean>>({
    '.': true,
    schemas: true,
    references: true,
    examples: true,
    scripts: false,
    tests: false,
    agents: false,
  });

  selectedSandboxFixtureId = $state<string>('sbx-gmr-valid-sc03');
  sandboxInputJson = $state<string>(this.dataset.v22Capabilities.sandboxFixtures[0].inputJson);
  sandboxOutputJson = $state<string>(
    this.dataset.v22Capabilities.sandboxFixtures[0].expectedOutputJson,
  );

  selectedToolOperationId = $state<string>('top-external-render-dispatch');
  simulatedToolFailureCode = $state<FailureCode>('unknown_outcome');

  capabilityReadinessPurpose = $state<CapabilityReadinessPurpose>('certification-review');
  capDiffBaselineRevisionId = $state<string>('caprev-generated-media-review-v13');
  capDiffCandidateRevisionId = $state<string>('caprev-generated-media-review-v14-extnet');

  selectedResolutionPresetId = $state<string>('task-req-sc03-image-review');
  activeResolutionRequest = $state<CapabilityResolutionTaskRequest>(
    this.dataset.v22Capabilities.resolutionPresets[0],
  );

  selectedCapabilityPackId = $state<string>('pack-media-qa');
  packHandoffDestination = $state<'Agents V21' | 'Creative Workflows V12'>('Agents V21');
  packHandoffTargetId = $state<string>('AGT-014');
  lastPackHandoffSummary = $state<string | null>(null);

  // Skill Creation Studio & Untrusted Import Modal State (Sections 8.2, 16)
  skillCreationModalOpen = $state<boolean>(false);
  skillCreationMethod = $state<SkillCreationMethod>('import-existing-skill');
  skillImportManifestJson = $state<string>(
    this.dataset.v22Capabilities.sampleValidSkillManifestJson,
  );
  lastSkillManifestValidation = $state<ImportedCapabilityManifestValidation | null>(null);
  newCapabilityCanonicalName = $state<string>('dialogue-pacing-audit-skill');
  newCapabilityDisplayName = $state<string>('Dialogue Pacing & Pause Audit Skill');
  newCapabilityOwnerRef = $state<string>('Story Intelligence');
  newCapabilityExecKind = $state<V22ExecutionKind>('instruction-only');
  newCapabilityDescription = $state<string>(
    'Instruction-only pacing and breath-pause checklist for approved narrative beats (0 scripts).',
  );

  // Draft-Only Undo/Redo Stack for Skills & Tools V22 (Section 27 — never erases released revisions or certs!)
  capabilityDraftUndoStack = $state<
    Array<{
      revisionId: string;
      description: string;
      missionPurpose: string;
      instructionMarkdown: string;
    }>
  >([]);
  capabilityDraftRedoStack = $state<
    Array<{
      revisionId: string;
      description: string;
      missionPurpose: string;
      instructionMarkdown: string;
    }>
  >([]);

  // Section 28 16-Step First End-to-End Vertical Slice State
  skillsV22SliceStep = $state<number>(1);
  skillsV22SliceDraftId = $state<string | null>(null);
  skillsV22SliceLog = $state<readonly string[]>([
    '[Step 1/16] Selected canonical reference capability generated-media-review-skill (v1.3-demo) owned by Media Intelligence.',
  ]);

  selectedModelId = $state<string>('mdl-vas-cloud-vision-pro');
  selectedProviderId = $state<string>('prv-cloud-beta-vision');
  providerCategoryFilter = $state<string>('all');

  selectedRunId = $state<string>('RUN-2041');
  runStatusFilter = $state<string>('all');
  replayMode = $state<ReplayMode>('inspect-recorded');
  lastReplaySummary = $state<string | null>(null);

  selectedApprovalId = $state<string>('APR-301');
  selectedGrantTestResult = $state<string | null>(null);

  selectedReleaseCandidateId = $state<string>('RC-AGT014-V13');

  // Interactive Council Composer Simulator State
  councilSimInput = $state<TaskComplexityAssessmentInput>({
    deterministicValidatorAvailable: false,
    requiredCapabilityCount: 2,
    requiresIndependentCritique: true,
    crossDomainCoordination: false,
    riskLevel: 'moderate',
    unresolvedPolicyConflict: false,
    availableBudgetMicrosUsd: 90_000,
    minSingleAgentCostMicrosUsd: 18_000,
    minCouncilCostMicrosUsd: 42_000,
    maxLatencyMs: 6000,
  });

  // Interactive Model Routing Simulator State
  routingSimRequest = $state<ModelRoutingRequest>({
    workspaceId: 'VAS',
    taskRef: { entityId: 'TASK-SC03-MEDIA-REVIEW', revisionId: 'r1' },
    requiredCapabilities: ['text', 'vision', 'structured-output'],
    privacy: 'approved-cloud',
    allowedProviderIds: [
      'prv-cloud-beta-vision',
      'prv-cloud-alpha-inference',
      'prv-local-llama-runtime',
    ],
    estimatedInputTokens: 5640,
    reservedOutputTokens: 2048,
    maxCostMicrosUsd: 65_000,
    maxLatencyMs: 6000,
    preference: 'balanced',
    approvedFallbackRouteIds: ['route-alpha-vision-std'],
  });

  // Interactive Permission Policy Simulator State
  policySimState = $state<{
    agentId: string;
    operationContractId: string;
    resourceKind: string;
    resourceId: string;
    targetWorkspaceId: string;
    expectedRevision: string;
    actualRevision: string;
    providerId: string;
    authorityMode: AuthorityMode;
  }>({
    agentId: 'AGT-014',
    operationContractId: 'op-request-asset-registration',
    resourceKind: 'staged-artifact',
    resourceId: 'ART-STG-901',
    targetWorkspaceId: 'VAS',
    expectedRevision: 'r1',
    actualRevision: 'r1',
    providerId: 'prv-cloud-beta-vision',
    authorityMode: 'execute-with-approval',
  });

  // Interactive Invocation Simulator State
  invocationSimCapabilityId = $state<string>('image-generation-production-brief-skill');

  // Interactive First End-to-End Vertical Slice (Section 39)
  sceneId = $state('SC-03');
  sceneRunId = $state('');
  sceneAvailable = $derived.by(
    () =>
      !this.isEmptyOperationalView &&
      this.workspaceId === 'VAS' &&
      this.activeWorkspaceMeta.defaultProjectId === 'proj-sc03-departure',
  );
  sceneChoices = $derived(
    this.sceneAvailable
      ? this.contextItems.filter(
          (i) =>
            i.workspaceId === this.workspaceId &&
            i.projectId === this.activeWorkspaceMeta.defaultProjectId &&
            i.sourceModule === 'Script' &&
            i.expectedLatestRevisionId === i.sourceRef.revisionId,
        )
      : [],
  );
  sceneRun = $derived(
    this.sceneAvailable ? this.runs.find((r) => r.id === this.sceneRunId) : undefined,
  );
  sceneSnapshot = $derived(this.operationSnapshots.find((s) => s.runId === this.sceneRun?.id));
  sceneRequest = $derived.by(() =>
    this.scopedApprovals.find((r) => r.operationSnapshotId === this.sceneSnapshot?.id),
  );
  sceneArtifact = $derived.by(() =>
    this.scopedArtifacts.find((a) => a.originRunId === this.sceneRun?.id),
  );
  sceneEvents = $derived(this.runEvents.filter((e) => e.runId === this.sceneRun?.id));

  private now() {
    return new Date(Date.UTC(2026, 11, 4, 11, 0, this.runEvents.length)).toISOString();
  }

  private log(
    run: AgentRun,
    eventType: RunEvent['eventType'],
    summary: string,
    evidenceRefs: string[] = [],
    human = false,
  ) {
    const sequence = this.runEvents.filter((e) => e.runId === run.id).length + 1;
    this.runEvents.push({
      id: run.id + '-' + sequence,
      runId: run.id,
      sequence,
      eventType,
      summary,
      evidenceRefs,
      occurredAt: this.now(),
      sourceRef: run.sourceTaskRef,
      actorRef: human
        ? { kind: 'human', id: 'human:operator-session' }
        : { kind: 'system', id: 'fixture-coordinator' },
    });
    this.statusNotice = summary;
  }

  verticalSlice = $state<VerticalSliceState>({
    preset: 'happy-path',
    phase: '1-scene-selected',
    sceneId: 'SC-03',
    sceneRevision: 'r7',
    selectedCapabilityId: 'image-generation-production-brief-skill',
    selectedAgentId: 'AGT-014',
    selectedRouteId: 'route-beta-vision-pro',
    generationApproved: false,
    stagedArtifactId: null,
    reviewVerdict: 'pending',
    registrationApproved: false,
    canonicalLibraryRef: null,
    registrationIdempotencyKey: 'idem-vslice-sc03-r7-reg',
    statusBanner:
      'Ready: Approved Scene SC-03@r7 selected. Step through context firewall, routing, generation approval, specialist review, and separate Library registration.',
    stepsLog: ['[Step 1] Selected approved canonical scene SC-03@r7 in workspace VAS.'],
  });

  // ==========================================================================
  // Derived Control-Plane Computations ($derived)
  // ==========================================================================

  activeWorkspaceMeta = $derived.by((): AiSystemWorkspaceDescriptor => {
    const base = this.workspaces.find((w) => w.id === this.workspaceId) ?? this.workspaces[0];
    if (!this.scopedSession) return base;
    return {
      ...base,
      defaultProjectId: this.scopedProjectId,
      projectLabel: this.scopedProjectTitle ?? `${base.label} (Workspace Scope)`,
      isEmptyDemo: false,
    };
  });

  isEmptyOperationalView = $derived(
    this.scopeMode === 'global-configuration' || Boolean(this.activeWorkspaceMeta.isEmptyDemo),
  );

  scopedRuns = $derived.by(() => {
    if (this.isEmptyOperationalView) return [];
    const q = this.searchQuery.trim().toLowerCase();
    return this.runs.filter((run) => {
      if (
        run.workspaceId !== this.workspaceId ||
        run.projectId !== this.activeWorkspaceMeta.defaultProjectId
      )
        return false;
      if (this.runStatusFilter !== 'all' && run.status !== this.runStatusFilter) return false;
      if (!q) return true;
      return (
        run.id.toLowerCase().includes(q) ||
        run.taskTitle.toLowerCase().includes(q) ||
        run.sourceModule.toLowerCase().includes(q)
      );
    });
  });

  scopedApprovals = $derived.by(() => {
    if (this.isEmptyOperationalView) return [];
    return this.approvalRequests.filter((req) => {
      const snap = this.operationSnapshots.find((s) => s.id === req.operationSnapshotId);
      return (
        snap?.workspaceId === this.workspaceId &&
        snap.projectId === this.activeWorkspaceMeta.defaultProjectId
      );
    });
  });

  pendingApprovalsCount = $derived(
    this.scopedApprovals.filter((a) => a.status === 'pending').length,
  );

  scopedArtifacts = $derived.by(() => {
    if (this.isEmptyOperationalView) return [];
    return this.stagedArtifacts.filter(
      (a) =>
        a.workspaceId === this.workspaceId &&
        a.projectId === this.activeWorkspaceMeta.defaultProjectId,
    );
  });

  scopedGrants = $derived(
    this.executionGrants.filter(
      (g) =>
        !this.isEmptyOperationalView &&
        g.workspaceId === this.workspaceId &&
        this.operationSnapshots.some(
          (s) =>
            s.id === g.operationSnapshotId &&
            s.projectId === this.activeWorkspaceMeta.defaultProjectId,
        ),
    ),
  );
  scopedSessionMemories = $derived.by(() => {
    if (this.isEmptyOperationalView) return [];
    return this.v24Memories.filter((m) => {
      if (m.scope.kind === 'global' || m.scope.kind === 'shared') return false;
      if (m.scope.workspaceId !== this.workspaceId) return false;
      if (this.scopedSession && this.scopedProjectId !== null && m.scope.kind === 'project') {
        return m.scope.projectId === this.scopedProjectId;
      }
      if (this.scopedSession && this.scopedProjectId === null && m.scope.kind === 'project') {
        return false;
      }
      return true;
    });
  });

  scopedReceipts = $derived(
    this.domainReceipts.filter(
      (r) =>
        !this.isEmptyOperationalView &&
        this.domainCommands.some(
          (c) =>
            c.id === r.commandId &&
            c.workspaceId === this.workspaceId &&
            c.projectId === this.activeWorkspaceMeta.defaultProjectId,
        ),
    ),
  );

  activeBudgetAccount = $derived(
    this.isEmptyOperationalView
      ? null
      : (this.budgetAccounts.find(
          (b) => b.workspaceId === this.workspaceId && b.scopeLevel === 'workspace',
        ) ?? null),
  );

  activeBudgetSummary = $derived(
    this.activeBudgetAccount
      ? calculateAvailableBudget(this.activeBudgetAccount, this.budgetReservations)
      : null,
  );

  activeStopConditions = $derived(
    this.activeBudgetSummary
      ? evaluateStopConditions({
          budgetSummary: this.activeBudgetSummary,
          runPolicy: this.runPolicies[0],
          reviewRoundsUsed: 1,
          retriesUsed: 0,
          elapsedWallTimeMs: 12400,
          invalidOutputDetected: false,
          permissionRevoked: false,
          providerUnavailable: false,
          humanCancelled: false,
        })
      : null,
  );

  assembledContextPacket = $derived(
    buildContextPacket({
      packetId: `cpkt-live-${this.workspaceId}`,
      workspaceId: this.workspaceId,
      projectId: this.activeWorkspaceMeta.defaultProjectId,
      taskRef: {
        entityId: this.scopedSession
          ? `TASK-${this.scopedProjectId ?? this.workspaceId}`
          : 'TASK-SC03-MEDIA-REVIEW',
        revisionId: 'r1',
      },
      agentRef: { entityId: 'AGT-014', revisionId: 'agt-014-rev-v12' },
      candidateItems: this.isEmptyOperationalView
        ? []
        : this.scopedSession
          ? this.contextItems.filter((i) => i.workspaceId === this.workspaceId)
          : this.contextItems.filter(
              (i) =>
                i.workspaceId === this.workspaceId &&
                (!i.projectId || i.projectId === this.activeWorkspaceMeta.defaultProjectId) &&
                (i.sourceModule !== 'Script' || i.sourceRef.entityId === this.sceneId) &&
                (this.sceneId === 'SC-03' || i.sourceModule !== 'Storyboard'),
            ),
      contextPolicy: this.contextPolicies[0],
      budgetAllocation: {
        trustedInstructionsTokens: 820,
        taskDescriptionTokens: 440,
        projectReferencesTokens: 2800,
        selectedSkillInstructionsTokens: 690,
        requiredResourcesTokens: 480,
        reviewedKnowledgeTokens: 620,
        operationalMemoryTokens: 320,
        expectedToolOutputTokens: 630,
        reservedModelOutputTokens: 2048,
        maxTaskInputBudgetTokens: 12000,
      },
      targetProviderLocation: 'cloud',
      scopeMode: this.scopeMode,
      createdAt: '2026-12-04T09:15:00Z',
    }),
  );

  // Agent Registry Projections (Reconciled V20 + V21 Multi-Axis Search, Filter & Sort — Section 11)
  filteredAgents = $derived.by(() => {
    const q = `${this.searchQuery} ${this.agentsLocalSearch}`.trim().toLowerCase();
    const list = this.agents.filter((agent) => {
      const activeRev =
        this.agentRevisions.find(
          (r) => r.id === (agent.defaultReleasedRevisionId ?? agent.activeRevisionId),
        ) ?? this.agentRevisions.find((r) => r.agentId === agent.id);
      const revState = activeRev ? resolveAgentRevisionState(activeRev) : 'draft';
      const availability = resolveAgentAvailability(agent, activeRev, this.quarantines);
      const depHealth = activeRev
        ? resolveAgentDependencies(activeRev, this.capabilityRevisions, this.quarantines).health
        : 'healthy';

      if (this.agentRoleFilter !== 'all' && agent.taxonomyRole !== this.agentRoleFilter) {
        return false;
      }
      if (this.agentStatusFilter !== 'all' && activeRev?.releaseStatus !== this.agentStatusFilter) {
        return false;
      }
      if (this.agentFamilyFilter !== 'all' && agent.familyRef !== this.agentFamilyFilter) {
        return false;
      }
      if (this.agentRevisionStateFilter !== 'all' && revState !== this.agentRevisionStateFilter) {
        return false;
      }
      if (this.agentAvailabilityFilter !== 'all' && availability !== this.agentAvailabilityFilter) {
        return false;
      }
      if (this.agentDepHealthFilter !== 'all' && depHealth !== this.agentDepHealthFilter) {
        return false;
      }
      if (this.agentCapabilityFilter !== 'all' && activeRev) {
        const bindings = resolveCapabilityBindings(activeRev, this.agentCapabilityBindings);
        if (!bindings.some((b) => b.capabilityRef.entityId === this.agentCapabilityFilter)) {
          return false;
        }
      }
      if (this.agentConsumerFilter !== 'all') {
        const hasAuthorizedConsumer = this.agentConsumerBindings.some(
          (cb) =>
            cb.agentRevisionRef.entityId === agent.id &&
            cb.consumerModule === this.agentConsumerFilter &&
            this.scopeMode !== 'global-configuration' &&
            cb.workspaceId === this.workspaceId,
        );
        if (!hasAuthorizedConsumer) return false;
      }

      if (!q) return true;
      const tagsText = (agent.tags ?? []).join(' ').toLowerCase();
      return (
        agent.id.toLowerCase().includes(q) ||
        agent.name.toLowerCase().includes(q) ||
        (agent.familyRef ?? '').toLowerCase().includes(q) ||
        agent.taxonomyRole.toLowerCase().includes(q) ||
        tagsText.includes(q) ||
        Boolean(activeRev?.mission.toLowerCase().includes(q))
      );
    });

    return [...list].sort((left, right) => {
      const leftRev = this.agentRevisions.find(
        (r) => r.id === (left.defaultReleasedRevisionId ?? left.activeRevisionId),
      );
      const rightRev = this.agentRevisions.find(
        (r) => r.id === (right.defaultReleasedRevisionId ?? right.activeRevisionId),
      );
      if (this.agentSortBy === 'revision') {
        return (rightRev?.version ?? '').localeCompare(leftRev?.version ?? '');
      }
      if (this.agentSortBy === 'review-state') {
        const lState = leftRev ? resolveAgentRevisionState(leftRev) : 'draft';
        const rState = rightRev ? resolveAgentRevisionState(rightRev) : 'draft';
        return lState.localeCompare(rState);
      }
      return left.id.localeCompare(right.id);
    });
  });

  selectedAgent = $derived(
    this.agents.find((a) => a.id === this.selectedAgentId) ?? this.agents[0],
  );

  selectedAgentRevisions = $derived(
    this.agentRevisions.filter((r) => r.agentId === this.selectedAgent.id),
  );

  selectedAgentRevision = $derived(
    this.selectedAgentRevisions.find((r) => r.id === this.selectedAgentRevisionId) ??
      this.selectedAgentRevisions[0],
  );

  selectedAgentEligibility = $derived(
    evaluateAgentEligibility(
      this.selectedAgent,
      this.selectedAgentRevision,
      this.workspaceId,
      this.capabilityRevisions,
      this.quarantines,
    ),
  );

  selectedAgentDependencyHealth = $derived(
    resolveAgentDependencies(
      this.selectedAgentRevision,
      this.capabilityRevisions,
      this.quarantines,
    ),
  );

  // ==========================================================================
  // Agents V21 Derived Engineering Projections ($derived — Section 41)
  // ==========================================================================

  selectedAgentMission = $derived(
    this.agentMissions.find((m) => m.id === this.selectedAgentRevision.missionRef?.entityId) ??
      this.agentMissions[0],
  );

  selectedAgentInstruction = $derived(
    this.instructions.find(
      (i) =>
        i.id === this.selectedAgentRevision.instructionRevisionRef.entityId &&
        i.version === this.selectedAgentRevision.instructionRevisionRef.revisionId,
    ) ?? this.instructions[0],
  );

  selectedAgentInstructionProfile = $derived(
    this.instructionProfiles.find(
      (p) =>
        p.instructionRevisionRef.entityId ===
          this.selectedAgentRevision.instructionRevisionRef.entityId &&
        p.instructionRevisionRef.revisionId ===
          this.selectedAgentRevision.instructionRevisionRef.revisionId,
    ) ?? null,
  );

  selectedAgentBindings = $derived(
    resolveCapabilityBindings(this.selectedAgentRevision, this.agentCapabilityBindings),
  );

  bindingAssessmentsByRevisionId = $derived.by(() => {
    const map = new Map<string, ReturnType<typeof assessBindingEligibility>[]>();
    for (const rev of this.agentRevisions) {
      const bindings = resolveCapabilityBindings(rev, this.agentCapabilityBindings);
      map.set(
        rev.id,
        bindings.map((binding) =>
          assessBindingEligibility({
            revision: rev,
            binding,
            capabilityIdentities: this.capabilityIdentities,
            capabilityRevisions: this.capabilityRevisions,
            certificationReceipts: this.certificationReceipts,
            quarantines: this.quarantines,
            permissionPolicies: this.permissionPolicies,
            activationRules: this.activationRules,
            contracts: this.contractSpecifications,
            currentPolicyRevisionId: 'v2.0',
          }),
        ),
      );
    }
    return map;
  });

  selectedAgentBindingAssessments = $derived(
    this.bindingAssessmentsByRevisionId.get(this.selectedAgentRevision.id) ?? [],
  );

  selectedAgentCapabilityCoverage = $derived(
    assessRequiredCapabilityCoverage({
      mission: this.selectedAgentMission,
      bindings: this.selectedAgentBindings,
      assessments: this.selectedAgentBindingAssessments,
    }),
  );

  selectedAgentInputContract = $derived(
    this.contractSpecifications.find(
      (c) =>
        c.direction === 'input' &&
        c.schemaRef.entityId === this.selectedAgentRevision.inputSchemaRef.entityId &&
        c.schemaRef.revisionId === this.selectedAgentRevision.inputSchemaRef.revisionId,
    ),
  );

  selectedAgentOutputContract = $derived(
    this.contractSpecifications.find(
      (c) =>
        c.direction === 'output' &&
        c.schemaRef.entityId === this.selectedAgentRevision.outputSchemaRef.entityId &&
        c.schemaRef.revisionId === this.selectedAgentRevision.outputSchemaRef.revisionId,
    ),
  );

  selectedAgentModelCompatibility = $derived(
    assessModelPolicyCompatibility({
      revision: this.selectedAgentRevision,
      workspaceId: this.workspaceId,
      modelPolicies: this.modelPolicies,
      routes: this.modelRoutes,
      models: this.models,
      providers: this.providers,
      pricingFixtures: this.pricingFixtures,
    }),
  );

  selectedAgentContextResolution = $derived(
    resolveContextRequirements({
      revision: this.selectedAgentRevision,
      workspaceId: this.workspaceId,
      scopeMode: this.scopeMode,
      contextPolicies: this.contextPolicies,
      memoryPolicies: this.memoryPolicies,
      contextItems: this.contextItems,
    }),
  );

  selectedAgentLintDiagnostics = $derived(
    detectConfigurationConflicts({
      agent: this.selectedAgent,
      allAgents: this.agents,
      revision: this.selectedAgentRevision,
      allRevisions: this.agentRevisions,
      mission: this.selectedAgentMission,
      instructions: this.instructions,
      instructionProfiles: this.instructionProfiles,
      bindings: this.selectedAgentBindings,
      permissionPolicies: this.permissionPolicies,
      contracts: this.contractSpecifications,
    }),
  );

  selectedAgentAuthorityEnvelope = $derived(
    resolveEffectiveAuthority({
      agent: this.selectedAgent,
      revision: this.selectedAgentRevision,
      workspaceId: this.workspaceId,
      permissionPolicies: this.permissionPolicies,
      activePolicyRevisionId: 'v2.0',
      budgetSummary: this.activeBudgetSummary,
      estimatedOperationCostMicrosUsd: 18_000,
    }),
  );

  selectedAgentCreationState = $derived(
    deriveCreationState({
      hasIdentityAndMission: Boolean(
        this.selectedAgent.name.trim() && this.selectedAgentMission?.purpose.trim(),
      ),
      lintFindings: this.selectedAgentLintDiagnostics.findings,
      bindingAssessments: this.selectedAgentBindingAssessments,
      hasPendingPolicyProposal: this.policyProposals.some(
        (p) =>
          p.agentId === this.selectedAgent.id &&
          p.draftRevisionId === this.selectedAgentRevision.id &&
          p.status === 'pending-governance-review',
      ),
    }),
  );

  readinessByPurpose = $derived.by(() => {
    const purposes: readonly ReadinessPurpose[] = [
      'configuration',
      'evaluation-request',
      'release',
      'simulated-invocation',
    ];
    return Object.fromEntries(
      purposes.map((purpose) => [
        purpose,
        assessReadiness({
          agent: this.selectedAgent,
          allAgents: this.agents,
          revision: this.selectedAgentRevision,
          allRevisions: this.agentRevisions,
          purpose,
          taskRef:
            purpose === 'simulated-invocation'
              ? { entityId: 'TASK-SC03-MEDIA-REVIEW', revisionId: 'r1' }
              : null,
          workspaceId: this.workspaceId,
          scopeMode: this.scopeMode,
          mission: this.selectedAgentMission,
          instructions: this.instructions,
          instructionProfiles: this.instructionProfiles,
          bindings: this.selectedAgentBindings,
          bindingAssessments: this.selectedAgentBindingAssessments,
          contracts: this.contractSpecifications,
          modelPolicies: this.modelPolicies,
          routes: this.modelRoutes,
          models: this.models,
          providers: this.providers,
          pricingFixtures: this.pricingFixtures,
          contextPolicies: this.contextPolicies,
          memoryPolicies: this.memoryPolicies,
          contextItems: this.contextItems,
          permissionPolicies: this.permissionPolicies,
          quarantines: this.quarantines,
          evaluationRuns: this.evaluationRuns,
          releaseCandidates: this.releaseCandidates,
          budgetSummary: this.activeBudgetSummary,
          activePolicyRevisionId: 'v2.0',
          assessedAt: '2026-12-05T10:00:00Z',
        }),
      ]),
    ) as Record<ReadinessPurpose, ReturnType<typeof assessReadiness>>;
  });

  activeReadinessPassport = $derived(this.readinessByPurpose[this.readinessPurpose]);

  agentCapabilityMatrix = $derived.by(() => {
    const revMap = new Map<string, AgentRevision>();
    for (const agent of this.agents) {
      const rev =
        agent.id === this.selectedAgent.id
          ? this.selectedAgentRevision
          : (this.agentRevisions.find(
              (r) => r.id === (agent.defaultReleasedRevisionId ?? agent.activeRevisionId),
            ) ?? this.agentRevisions.find((r) => r.agentId === agent.id));
      if (rev) revMap.set(agent.id, rev);
    }
    return buildAgentCapabilityMatrix({
      agents: this.agents,
      revisionsByAgentId: revMap,
      allBindings: this.agentCapabilityBindings,
      assessmentsByRevisionId: this.bindingAssessmentsByRevisionId,
    });
  });

  selectedAgentRelationships = $derived(
    deriveAgentRelationships({
      selectedAgent: this.selectedAgent,
      selectedRevision: this.selectedAgentRevision,
      allAgents: this.agents,
      allRevisions: this.agentRevisions,
      allBindings: this.agentCapabilityBindings,
      consumerBindings: this.agentConsumerBindings,
      roleBlueprints: this.roleBlueprints,
      councilProfiles: this.councilProfiles,
      delegationPolicies: this.delegationPolicies,
      workspaceId: this.workspaceId,
      scopeMode: this.scopeMode,
    }),
  );

  overlapPartnerAgent = $derived(
    this.agents.find(
      (a) => a.id === this.overlapPartnerAgentId && a.id !== this.selectedAgent.id,
    ) ??
      this.agents.find((a) => a.id !== this.selectedAgent.id) ??
      this.agents[0],
  );

  overlapPartnerRevision = $derived(
    this.agentRevisions.find(
      (r) =>
        r.id ===
        (this.overlapPartnerAgent.defaultReleasedRevisionId ??
          this.overlapPartnerAgent.activeRevisionId),
    ) ??
      this.agentRevisions.find((r) => r.agentId === this.overlapPartnerAgent.id) ??
      this.agentRevisions[0],
  );

  selectedOverlapAssessment = $derived.by(() => {
    const partnerMission = this.agentMissions.find(
      (m) => m.id === this.overlapPartnerRevision.missionRef?.entityId,
    );
    const partnerBindings = resolveCapabilityBindings(
      this.overlapPartnerRevision,
      this.agentCapabilityBindings,
    );
    return assessAgentOverlap({
      leftAgent: this.selectedAgent,
      leftRevision: this.selectedAgentRevision,
      leftMission: this.selectedAgentMission,
      leftBindings: this.selectedAgentBindings,
      rightAgent: this.overlapPartnerAgent,
      rightRevision: this.overlapPartnerRevision,
      rightMission: partnerMission,
      rightBindings: partnerBindings,
      consumerBindings: this.agentConsumerBindings,
      evaluationRuns: this.evaluationRuns,
      workspaceId: this.workspaceId,
      scopeMode: this.scopeMode,
    });
  });

  mediaAuthenticityGapReport = $derived(
    detectCapabilityGaps({
      taskTitle: 'Media Authenticity & Rights Review (Section 28 Reference)',
      requirements: this.mediaAuthenticityGapRequirements,
      agents: this.agents,
      revisions: this.agentRevisions,
      missions: this.agentMissions,
      allBindings: this.agentCapabilityBindings,
      capabilityRevisions: this.capabilityRevisions,
      certificationReceipts: this.certificationReceipts,
      permissionPolicies: this.permissionPolicies,
      quarantines: this.quarantines,
      workspaceId: this.workspaceId,
      currentPolicyRevisionId: 'v2.0',
    }),
  );

  boundaryCollisions = $derived(
    detectBoundaryCollisions({
      agents: this.agents,
      revisions: this.agentRevisions,
      contracts: this.contractSpecifications,
    }),
  );

  selectedCouncilProfile = $derived(
    this.councilProfiles.find((cp) => cp.id === this.selectedCouncilProfileId) ??
      this.councilProfiles[0],
  );

  minimalCouncilPreview = $derived(
    composeMinimalCouncil({
      profile: this.selectedCouncilProfile,
      workspaceId: this.workspaceId,
      requiresIndependentCritique:
        this.councilPreviewIndependentCritique ||
        this.selectedCouncilProfile.id === 'CP-INDEP-STRICT',
      requiresCrossDomainCoordination: this.councilPreviewCrossDomain,
      requireDistinctModelForIndependence:
        this.councilPreviewStrictModelDiversity ||
        this.selectedCouncilProfile.id === 'CP-INDEP-STRICT',
      availableBudgetMicrosUsd: this.activeBudgetSummary?.availableMicrosUsd ?? 90_000,
      agents: this.agents,
      revisions: this.agentRevisions,
      allBindings: this.agentCapabilityBindings,
      assessmentsByRevisionId: this.bindingAssessmentsByRevisionId,
      quarantines: this.quarantines,
      modelPolicies: this.modelPolicies,
      routes: this.modelRoutes,
      models: this.models,
      providers: this.providers,
      pricingFixtures: this.pricingFixtures,
    }),
  );

  selectedHandoff = $derived(
    this.agentHandoffs.find((h) => h.id === this.selectedHandoffId) ?? this.agentHandoffs[0],
  );

  selectedHandoffValidation = $derived(
    validateHandoff({
      handoff: this.selectedHandoff,
      agents: this.agents,
      revisions: this.agentRevisions,
      contracts: this.contractSpecifications,
      quarantines: this.quarantines,
      delegationPolicies: this.delegationPolicies,
      permissionPolicies: this.permissionPolicies,
      executionGrants: this.executionGrants,
      operationSnapshots: this.operationSnapshots,
      operationContracts: this.operationContracts,
      originatingActorAllowedOps: [
        'op-read-approved-scene-brief',
        'op-inspect-staged-media',
        'op-compile-image-brief',
        'op-stage-review-report',
        'op-request-asset-registration',
      ],
      workspaceAllowedOps: [
        'op-read-approved-scene-brief',
        'op-inspect-staged-media',
        'op-compile-image-brief',
        'op-stage-generated-media',
        'op-stage-review-report',
        'op-request-asset-registration',
      ],
      parentTaskAllowedOps: [
        'op-read-approved-scene-brief',
        'op-inspect-staged-media',
        'op-stage-review-report',
      ],
      authorizedContextSnapshotIds: ['cpkt-sc03-r7-01', `cpkt-live-${this.workspaceId}`],
      remainingBudgetMicrosUsd: this.activeBudgetSummary?.availableMicrosUsd ?? 90_000,
      nowIso: '2026-12-05T10:00:00Z',
    }),
  );

  compareBaselineRevision = $derived(
    this.selectedAgentRevisions.find((r) => r.id === this.compareBaselineRevisionId) ??
      this.selectedAgentRevisions.find((r) => resolveAgentRevisionState(r) === 'released') ??
      this.selectedAgentRevisions[0],
  );

  compareCandidateRevision = $derived(
    this.selectedAgentRevisions.find((r) => r.id === this.compareCandidateRevisionId) ??
      this.selectedAgentRevisions.find((r) => r.id !== this.compareBaselineRevision.id) ??
      this.compareBaselineRevision,
  );

  selectedRevisionDiffV21 = $derived.by(() => {
    const baseMission = this.agentMissions.find(
      (m) => m.id === this.compareBaselineRevision.missionRef?.entityId,
    );
    const candMission = this.agentMissions.find(
      (m) => m.id === this.compareCandidateRevision.missionRef?.entityId,
    );
    const baseBindings = resolveCapabilityBindings(
      this.compareBaselineRevision,
      this.agentCapabilityBindings,
    );
    const candBindings = resolveCapabilityBindings(
      this.compareCandidateRevision,
      this.agentCapabilityBindings,
    );
    return compareAgentRevisionsV21({
      baseline: this.compareBaselineRevision,
      candidate: this.compareCandidateRevision,
      baselineMission: baseMission,
      candidateMission: candMission,
      baselineBindings: baseBindings,
      candidateBindings: candBindings,
      contracts: this.contractSpecifications,
    });
  });

  selectedConsumerImpact = $derived.by(() => {
    const candBindings = resolveCapabilityBindings(
      this.compareCandidateRevision,
      this.agentCapabilityBindings,
    );
    const candAssessments =
      this.bindingAssessmentsByRevisionId.get(this.compareCandidateRevision.id) ?? [];
    return assessConsumerImpact({
      agent: this.selectedAgent,
      candidateRevision: this.compareCandidateRevision,
      candidateBindings: candBindings,
      candidateBindingAssessments: candAssessments,
      contracts: this.contractSpecifications,
      consumerBindings: this.agentConsumerBindings,
      quarantines: this.quarantines,
      workspaceId: this.workspaceId,
      scopeMode: this.scopeMode,
    });
  });

  evaluatedMigrationProposals = $derived.by(() =>
    this.migrationProposals.map((proposal) => {
      const cb = this.agentConsumerBindings.find((b) => b.id === proposal.consumerBindingId);
      const targetAgent = this.agents.find(
        (a) => a.id === proposal.proposedAgentRevisionRef.entityId,
      );
      const targetRev = this.agentRevisions.find(
        (r) =>
          r.agentId === proposal.proposedAgentRevisionRef.entityId &&
          r.id === proposal.proposedAgentRevisionRef.revisionId,
      );
      const targetBindings = targetRev
        ? resolveCapabilityBindings(targetRev, this.agentCapabilityBindings)
        : [];
      const targetAssessments = targetRev
        ? (this.bindingAssessmentsByRevisionId.get(targetRev.id) ?? [])
        : [];
      const check = validateMigrationProposal({
        proposal,
        consumerBinding: cb,
        targetAgent,
        targetRevision: targetRev,
        targetBindings,
        targetBindingAssessments: targetAssessments,
        contracts: this.contractSpecifications,
        evaluationRuns: this.evaluationRuns,
        quarantines: this.quarantines,
        activePolicyRevisionId: 'v2.0',
      });
      return { proposal, consumerBinding: cb, check };
    }),
  );

  selectedReplacementAssessment = $derived(
    assessReplacementEligibility({
      unavailableAgent: this.selectedAgent,
      unavailableRevision: this.selectedAgentRevision,
      unavailableMission: this.selectedAgentMission,
      unavailableBindings: this.selectedAgentBindings,
      workspaceId: this.workspaceId,
      maxCostMicrosUsd: 70_000,
      allAgents: this.agents,
      allRevisions: this.agentRevisions,
      allMissions: this.agentMissions,
      allBindings: this.agentCapabilityBindings,
      assessmentsByRevisionId: this.bindingAssessmentsByRevisionId,
      contracts: this.contractSpecifications,
      modelPolicies: this.modelPolicies,
      routes: this.modelRoutes,
      models: this.models,
      providers: this.providers,
      pricingFixtures: this.pricingFixtures,
      evaluationRuns: this.evaluationRuns,
      quarantines: this.quarantines,
      activePolicyRevisionId: 'v2.0',
    }),
  );

  selectedRetirementPlan = $derived(
    planAgentRetirement({
      agent: this.selectedAgent,
      targetAvailability: this.retirementTargetAvailability,
      reason: `Planned lifecycle transition for ${this.selectedAgent.id} (${this.selectedAgent.name}).`,
      revisions: this.agentRevisions,
      consumerBindings: this.agentConsumerBindings,
      councilProfiles: this.councilProfiles,
      runs: this.runs,
      replacementAssessment: this.selectedReplacementAssessment,
    }),
  );

  agentsSummaryMetrics = $derived.by(() => {
    let releasedRevisionsCount = 0;
    let activeDraftAgentsCount = 0;
    let prototypeAgentsCount = 0;
    let quarantinedAgentsCount = 0;
    let unresolvedDepsAgentsCount = 0;
    let reviewRequiredAgentsCount = 0;
    let policyBoundReleasedNumerator = 0;
    let releasedDenominator = 0;
    const families = new Set<string>();

    for (const agent of this.agents) {
      if (agent.familyRef) families.add(agent.familyRef);
      const agentRevs = this.agentRevisions.filter((r) => r.agentId === agent.id);
      const releasedRevs = agentRevs.filter((r) => resolveAgentRevisionState(r) === 'released');
      releasedRevisionsCount += releasedRevs.length;

      const primaryRev =
        this.agentRevisions.find(
          (r) => r.id === (agent.defaultReleasedRevisionId ?? agent.activeRevisionId),
        ) ?? agentRevs[0];
      const state = primaryRev ? resolveAgentRevisionState(primaryRev) : 'draft';
      const avail = resolveAgentAvailability(agent, primaryRev, this.quarantines);

      if (
        agent.currentDraftRevisionId ||
        agentRevs.some((r) => resolveAgentRevisionState(r) === 'draft')
      ) {
        activeDraftAgentsCount += 1;
      }
      if (state === 'prototype') prototypeAgentsCount += 1;
      if (avail === 'quarantined') quarantinedAgentsCount += 1;
      if (agentRevs.some((r) => resolveAgentRevisionState(r) === 'under-review')) {
        reviewRequiredAgentsCount += 1;
      }
      if (primaryRev) {
        const assessments = this.bindingAssessmentsByRevisionId.get(primaryRev.id) ?? [];
        if (assessments.some((a) => a.requirement === 'required' && a.eligibility !== 'eligible')) {
          unresolvedDepsAgentsCount += 1;
        }
        if (state === 'released') {
          releasedDenominator += 1;
          if (
            primaryRev.permissionPolicyRef.entityId === 'perm-pol-standard' &&
            primaryRev.permissionPolicyRef.revisionId === 'v2.0'
          ) {
            policyBoundReleasedNumerator += 1;
          }
        }
      }
    }

    return {
      registeredAgents: this.agents.length,
      releasedRevisions: releasedRevisionsCount,
      activeDraftAgents: activeDraftAgentsCount,
      prototypeAgents: prototypeAgentsCount,
      quarantinedAgents: quarantinedAgentsCount,
      distinctFamilies: families.size,
      councilProfilesCount: this.councilProfiles.length,
      unresolvedDependencyAgents: unresolvedDepsAgentsCount,
      reviewRequiredAgents: reviewRequiredAgentsCount,
      policyCoverageNumerator: policyBoundReleasedNumerator,
      policyCoverageDenominator: releasedDenominator,
      policyCoverageScopeLabel: 'perm-pol-standard@v2.0 across default released agents',
    };
  });

  councilRecommendation = $derived(selectCouncilPattern(this.councilSimInput));

  delegationDemoCheck = $derived(
    validateDelegation({
      callerAllowedOperations: ['op-compile-image-brief', 'op-stage-review-report'],
      workspaceAllowedOperations: [
        'op-compile-image-brief',
        'op-stage-generated-media',
        'op-stage-review-report',
        'op-request-asset-registration',
      ],
      taskAllowedOperations: ['op-compile-image-brief', 'op-stage-review-report'],
      receivingAgentAllowedOperations: ['op-stage-review-report'],
      grantAllowedOperations: ['op-stage-review-report'],
      requestedOperationIds: ['op-request-asset-registration'],
      callerWorkspaceId: 'VAS',
      targetWorkspaceId: 'VAS',
      currentDelegationDepth: 2,
      currentActiveAgents: 2,
      runPolicy: this.runPolicies[0],
      receivingAgentEligibility: this.selectedAgentEligibility,
    }),
  );

  // Capability Registry Projections
  allCapabilityRows = $derived(
    projectCapabilityRows(
      this.capabilityIdentities,
      this.capabilityRevisions,
      this.certificationReceipts,
      snapshotSkillStats,
    ),
  );

  filteredCapabilityRows = $derived.by(() => {
    const q = this.searchQuery.trim().toLowerCase();
    return this.allCapabilityRows.filter((row) => {
      if (this.capabilityKindFilter !== 'all' && row.kind !== this.capabilityKindFilter) {
        return false;
      }
      if (
        this.capabilityLifecycleFilter !== 'all' &&
        row.lifecycle !== this.capabilityLifecycleFilter
      ) {
        return false;
      }
      if (
        this.capabilityStageFilter !== 'all' &&
        row.lifecycleStage !== this.capabilityStageFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        row.id.toLowerCase().includes(q) ||
        row.name.toLowerCase().includes(q) ||
        row.lifecycleStage.toLowerCase().includes(q)
      );
    });
  });

  selectedCapabilityRevision = $derived(
    this.capabilityRevisions.find(
      (r) =>
        r.capabilityId === this.selectedCapabilityId && r.id === this.selectedCapabilityRevisionId,
    ) ??
      this.capabilityRevisions.find((r) => r.capabilityId === this.selectedCapabilityId) ??
      this.capabilityRevisions[0],
  );

  selectedCapabilityDefinition = $derived(
    this.capabilityIdentities.find((d) => d.id === this.selectedCapabilityId) ??
      this.capabilityIdentities[0],
  );

  selectedCapabilityRevisionsForIdentity = $derived(
    this.capabilityRevisions.filter((r) => r.capabilityId === this.selectedCapabilityDefinition.id),
  );

  v22FilteredCapabilityRows = $derived.by(() => {
    if (
      this.scopeMode !== 'global-configuration' &&
      Boolean(this.activeWorkspaceMeta.isEmptyDemo)
    ) {
      return [];
    }
    const q = `${this.searchQuery} ${this.capabilityLocalSearch}`.trim().toLowerCase();
    const list = this.allCapabilityRows.filter((row) => {
      const def = this.capabilityIdentities.find((d) => d.id === row.id);
      const rev = this.capabilityRevisions.find((r) => r.id === row.revisionId);
      if (!def || !rev) return false;

      // Cross-workspace scope guard in operational view
      if (
        this.scopeMode === 'workspace-operational' &&
        def.scope?.kind === 'workspace' &&
        def.scope.workspaceId !== this.workspaceId
      ) {
        return false;
      }

      if (this.capabilityKindFilter !== 'all' && row.kind !== this.capabilityKindFilter) {
        return false;
      }
      if (
        this.capabilityLifecycleFilter !== 'all' &&
        row.lifecycle !== this.capabilityLifecycleFilter
      ) {
        return false;
      }
      if (
        this.capabilityStageFilter !== 'all' &&
        row.lifecycleStage !== this.capabilityStageFilter
      ) {
        return false;
      }
      if (
        this.capabilityExecKindFilter !== 'all' &&
        resolveV22ExecutionKind(rev) !== this.capabilityExecKindFilter
      ) {
        return false;
      }
      const avail = resolveCapabilityAvailability(def, rev, this.quarantines);
      if (
        this.capabilityAvailabilityFilter !== 'all' &&
        avail !== this.capabilityAvailabilityFilter
      ) {
        return false;
      }
      const certStat = resolveCertificationStatus({
        revision: rev,
        certifications: this.v22Certifications,
        activePolicyRevisionId: 'v2.0',
        nowIso: '2026-12-12T12:00:00Z',
      }).status;
      if (this.capabilityCertFilter !== 'all' && certStat !== this.capabilityCertFilter) {
        return false;
      }
      if (this.capabilitySideEffectFilter !== 'all') {
        const eff = this.capabilityEffectProfiles.find((e) => e.id === rev.effectProfileRef);
        if (!eff || !eff.dataEffects.includes(this.capabilitySideEffectFilter as never)) {
          return false;
        }
      }
      if (this.capabilityConsumerModuleFilter !== 'all') {
        const hasConsumer = this.capabilityConsumerBindings.some(
          (cb) =>
            cb.pinnedCapabilityRef.entityId === def.id &&
            cb.ownerModule.includes(this.capabilityConsumerModuleFilter) &&
            cb.workspaceId === this.workspaceId,
        );
        if (!hasConsumer) return false;
      }

      if (!q) return true;
      return (
        row.id.toLowerCase().includes(q) ||
        row.name.toLowerCase().includes(q) ||
        (def.displayName ?? '').toLowerCase().includes(q) ||
        (def.ownerRef ?? '').toLowerCase().includes(q) ||
        row.lifecycleStage.toLowerCase().includes(q) ||
        rev.description.toLowerCase().includes(q)
      );
    });

    const curatedPriority = new Set([
      'generated-media-review-skill',
      'image-generation-production-brief-skill',
      'scene-prompt-packager-skill',
      'media-tool-handoff-router-skill',
      'external-media-result-ingest-skill',
      'generated-video-temporal-review-skill',
      'external-media-quality-review-skill',
      'media-production-handoff-router-skill',
      'story-asset-manifest-skill',
      'video-editor-handoff-skill',
      'viral-hooks',
      'audience-avatar',
      'story-comment-mining-skill',
      'short-form-auto-clip-skill',
      'deterministic-timecode-normalizer-skill',
      'hybrid-shot-continuity-skill',
      'cycle-alpha-packager-skill',
      'tool-brief-schema-check',
      'tool-media-inspect-metadata',
      'tool-comfy-stage-preview',
      'tool-external-render-dispatch',
      'tool-mcp-unverified-asset-fetch',
    ]);

    return [...list].sort((a, b) => {
      if (this.capabilitySortBy === 'curated-first') {
        const ap = curatedPriority.has(a.id) ? 0 : 1;
        const bp = curatedPriority.has(b.id) ? 0 : 1;
        if (ap !== bp) return ap - bp;
        if (a.id === 'generated-media-review-skill') return -1;
        if (b.id === 'generated-media-review-skill') return 1;
      }
      if (this.capabilitySortBy === 'stage') {
        const s = a.lifecycleStage.localeCompare(b.lifecycleStage);
        if (s !== 0) return s;
      }
      if (this.capabilitySortBy === 'findings') {
        const f = b.findingCount - a.findingCount;
        if (f !== 0) return f;
      }
      return a.id.localeCompare(b.id);
    });
  });

  selectedCapabilityMission = $derived(
    this.capabilityMissions.find((m) => m.id === this.selectedCapabilityRevision.missionRef) ??
      null,
  );

  selectedCapabilityInstructionDoc = $derived(
    this.capabilityInstructionDocs.find(
      (doc) => doc.id === this.selectedCapabilityRevision.instructionRef,
    ) ?? null,
  );

  selectedCapabilityInputSchema = $derived(
    this.capabilityContractSchemas.find(
      (s) =>
        s.id ===
        (this.selectedCapabilityRevision.v22InputSchemaId ??
          this.selectedCapabilityRevision.inputSchemaRef.entityId),
    ),
  );

  selectedCapabilityOutputSchema = $derived(
    this.capabilityContractSchemas.find(
      (s) =>
        s.id ===
        (this.selectedCapabilityRevision.v22OutputSchemaId ??
          this.selectedCapabilityRevision.outputSchemaRef.entityId),
    ),
  );

  selectedCapabilityFailureContract = $derived(
    this.capabilityFailureContracts.find(
      (fc) => fc.id === this.selectedCapabilityRevision.failureContractRef,
    ),
  );

  selectedCapabilityEffectProfile = $derived(
    this.capabilityEffectProfiles.find(
      (e) =>
        e.id === this.selectedCapabilityRevision.effectProfileRef ||
        e.capabilityRevisionRef === this.selectedCapabilityRevision.id,
    ),
  );

  selectedCapabilityProvenance = $derived(
    this.capabilityProvenanceRecords.find(
      (p) => p.capabilityRevisionRef === this.selectedCapabilityRevision.id,
    ),
  );

  selectedCapabilityResources = $derived.by(() => {
    const revResources = this.packageResources.filter(
      (r) =>
        r.capabilityRevisionRef.entityId === this.selectedCapabilityDefinition.id &&
        (r.capabilityRevisionRef.revisionId === this.selectedCapabilityRevision.id ||
          r.capabilityRevisionRef.revisionId ===
            (this.selectedCapabilityDefinition.defaultReleasedRevisionRef ??
              this.selectedCapabilityDefinition.activeRevisionId)),
    );
    if (revResources.length > 0) return revResources;

    // Synthesize safe read-only metadata nodes from Skills Map snapshot if unselected historical skill
    const snap = registrySnapshot.skills.find((s) => s.id === this.selectedCapabilityDefinition.id);
    if (!snap) return [];
    const fallbackRef = {
      entityId: this.selectedCapabilityDefinition.id,
      revisionId: this.selectedCapabilityRevision.id,
    };
    return [
      {
        id: `res-snap-${snap.id}-md`,
        capabilityRevisionRef: fallbackRef,
        path: `${snap.id}/SKILL.md`,
        directory: '.',
        fileName: 'SKILL.md',
        category: 'skill-md' as const,
        mediaType: 'text/markdown',
        sizeBytes: 2100,
        requiredByContract: true,
        present: true,
        safeTextPreview: `# ${snap.name} (${snap.id})\n\n${snap.description}\n\n> Historical Skills Map snapshot metadata (${registrySnapshot.generated}) — runtime contract unverified.`,
        unsupportedReason: null,
        provenanceNote: `2026-09-07 Skills Map snapshot (quality ${snap.quality}/100, ${snap.findingCount} finding(s)).`,
      },
      ...snap.scriptReferences.slice(0, 12).map((sp, idx) => ({
        id: `res-snap-${snap.id}-sc-${idx}`,
        capabilityRevisionRef: fallbackRef,
        path: sp,
        directory: 'scripts',
        fileName: sp.split('/').at(-1) ?? sp,
        category: sp.toLowerCase().endsWith('.exe')
          ? ('unsupported-binary' as const)
          : ('script' as const),
        mediaType: 'text/plain',
        sizeBytes: 1800,
        requiredByContract: false,
        present: true,
        safeTextPreview: `# Historical script listing only (${sp})\n# Never imported or executed in frontend.`,
        unsupportedReason: sp.toLowerCase().endsWith('.exe')
          ? 'Executable binary prohibited.'
          : null,
        provenanceNote: 'Historical Skills Map script path.',
      })),
    ];
  });

  selectedPackageResource = $derived(
    this.selectedCapabilityResources.find((r) => r.id === this.selectedResourceId) ??
      this.selectedCapabilityResources[0] ??
      null,
  );

  selectedCapabilityResourceValidation = $derived(
    validateRequiredResources({
      revision: this.selectedCapabilityRevision,
      resources: this.selectedCapabilityResources,
      entryPoints: this.registeredEntryPoints,
    }),
  );

  selectedCapabilityEntryPointValidation = $derived(
    validateEntryPointRegistration({
      revision: this.selectedCapabilityRevision,
      entryPoints: this.registeredEntryPoints,
      resources: this.selectedCapabilityResources,
    }),
  );

  selectedCapabilityInstructionLint = $derived(
    lintSkillInstructions({
      revision: this.selectedCapabilityRevision,
      instructionDoc: this.selectedCapabilityInstructionDoc ?? undefined,
      mission: this.selectedCapabilityMission ?? undefined,
      resources: this.selectedCapabilityResources,
      schemas: this.capabilityContractSchemas,
      entryPoints: this.registeredEntryPoints,
      failureContract: this.selectedCapabilityFailureContract,
    }),
  );

  sandboxInputValidation = $derived(
    validateInputFixture(
      this.sandboxInputJson,
      this.selectedCapabilityInputSchema,
      this.selectedCapabilityFailureContract,
    ),
  );

  sandboxOutputValidation = $derived(
    validateOutputFixture(
      this.sandboxOutputJson,
      this.selectedCapabilityOutputSchema,
      this.selectedCapabilityFailureContract,
    ),
  );

  selectedCapabilityCertificationV22 = $derived(
    resolveCertificationStatus({
      revision: this.selectedCapabilityRevision,
      certifications: this.v22Certifications,
      activePolicyRevisionId: 'v2.0',
      nowIso: '2026-12-12T12:00:00Z',
    }),
  );

  selectedCapabilityReadinessV22 = $derived(
    evaluateApplicableEvidenceChecks({
      definition: this.selectedCapabilityDefinition,
      revision: this.selectedCapabilityRevision,
      purpose: this.capabilityReadinessPurpose,
      resources: this.selectedCapabilityResources,
      entryPoints: this.registeredEntryPoints,
      inputSchema: this.selectedCapabilityInputSchema,
      outputSchema: this.selectedCapabilityOutputSchema,
      failureContract: this.selectedCapabilityFailureContract,
      dependencies: this.capabilityDependencies,
      allDefinitions: this.capabilityIdentities,
      allRevisions: this.capabilityRevisions,
      runtimes: this.runtimeRequirements,
      allSchemas: this.capabilityContractSchemas,
      effectProfile: this.selectedCapabilityEffectProfile,
      provenance: this.selectedCapabilityProvenance,
      certifications: this.v22Certifications,
      quarantines: this.quarantines,
      activePolicyRevisionId: 'v2.0',
      nowIso: '2026-12-12T12:00:00Z',
    }),
  );

  selectedCapabilityOrthogonalPosture = $derived(
    deriveCapabilityOrthogonalPosture({
      definition: this.selectedCapabilityDefinition,
      revision: this.selectedCapabilityRevision,
      structuralValidOutcome:
        this.selectedCapabilityReadinessV22.checks.find(
          (c) => c.checkpoint === '2-structural-validation',
        )?.outcome ?? 'not-evaluated',
      runtimeTestedOutcome:
        this.selectedCapabilityReadinessV22.checks.find(
          (c) => c.checkpoint === '6-runtime-verification',
        )?.outcome ?? 'not-evaluated',
      certificationStatus: this.selectedCapabilityCertificationV22.status,
      quarantines: this.quarantines,
    }),
  );

  selectedCapabilityEffectCheck = $derived(
    validateDeclaredEffects(this.selectedCapabilityEffectProfile),
  );

  selectedCapabilityProvenanceCheck = $derived(
    inspectProvenance(this.selectedCapabilityProvenance),
  );

  selectedCapabilityDependencyReport = $derived(
    resolvePinnedDependencies({
      revision: this.selectedCapabilityRevision,
      dependencies: this.capabilityDependencies,
      allDefinitions: this.capabilityIdentities,
      allRevisions: this.capabilityRevisions,
      runtimes: this.runtimeRequirements,
      schemas: this.capabilityContractSchemas,
      quarantines: this.quarantines,
    }),
  );

  mandatoryCycleReport = $derived(
    detectMandatoryDependencyCycles(this.capabilityDependencies, this.capabilityRevisions),
  );

  selectedCapabilityExtendedBlastRadius = $derived(
    deriveDependencyImpact({
      capabilityId: this.selectedCapabilityDefinition.id,
      revisionId: this.selectedCapabilityRevision.id,
      consumerBindings: this.capabilityConsumerBindings,
      dependencies: this.capabilityDependencies,
      revisions: this.capabilityRevisions,
      packs: this.capabilityPacks,
      certifications: this.v22Certifications,
      workspaceId: this.workspaceId,
      scopeMode: this.scopeMode,
    }),
  );

  selectedToolOperation = $derived(
    this.toolOperations.find((op) => op.id === this.selectedToolOperationId) ??
      this.toolOperations.find((op) => op.toolRevisionRef === this.selectedCapabilityRevision.id) ??
      this.toolOperations[0],
  );

  selectedToolRetryAssessment = $derived.by(() => {
    const eff = this.capabilityEffectProfiles.find(
      (e) => e.id === this.selectedToolOperation.effectProfileRef,
    );
    const rpol = this.toolRetryPolicies.find(
      (p) => p.id === this.selectedToolOperation.retryPolicyRef,
    );
    return assessRetrySafety({
      operation: this.selectedToolOperation,
      effectProfile: eff,
      retryPolicy: rpol,
      lastFailureCode: this.simulatedToolFailureCode,
    });
  });

  identityCollisionsV22 = $derived(
    detectCanonicalNameCollision({
      definitions: this.capabilityIdentities,
      toolOperations: this.toolOperations,
      aliases: this.capabilityAliases,
    }),
  );

  aliasResolutionPreview = $derived(
    resolveCapabilityAlias(
      this.aliasLookupQuery,
      this.capabilityIdentities,
      this.capabilityAliases,
    ),
  );

  prioritizedAuditFindings = $derived.by(() =>
    this.capabilityAuditFindings
      .map((finding) => {
        const rev =
          this.capabilityRevisions.find((r) => r.id === finding.capabilityRevisionRef) ??
          this.selectedCapabilityRevision;
        const evalRes = evaluateFindingApplicability({ finding, revision: rev });
        return { finding, ...evalRes };
      })
      .sort((a, b) => b.computedPriority - a.computedPriority),
  );

  capDiffBaselineRevision = $derived(
    this.capabilityRevisions.find((r) => r.id === this.capDiffBaselineRevisionId) ??
      this.selectedCapabilityRevisionsForIdentity[0] ??
      this.selectedCapabilityRevision,
  );

  capDiffCandidateRevision = $derived(
    this.capabilityRevisions.find((r) => r.id === this.capDiffCandidateRevisionId) ??
      this.selectedCapabilityRevisionsForIdentity[1] ??
      this.capDiffBaselineRevision,
  );

  capabilityGenomeDiffReport = $derived.by(() => {
    const base = this.capDiffBaselineRevision;
    const cand = this.capDiffCandidateRevision;
    return compareCapabilityRevisions({
      baseline: base,
      candidate: cand,
      baselineMission: this.capabilityMissions.find((m) => m.id === base.missionRef),
      candidateMission: this.capabilityMissions.find((m) => m.id === cand.missionRef),
      baselineInputSchema: this.capabilityContractSchemas.find(
        (s) => s.id === (base.v22InputSchemaId ?? base.inputSchemaRef.entityId),
      ),
      candidateInputSchema: this.capabilityContractSchemas.find(
        (s) => s.id === (cand.v22InputSchemaId ?? cand.inputSchemaRef.entityId),
      ),
      baselineOutputSchema: this.capabilityContractSchemas.find(
        (s) => s.id === (base.v22OutputSchemaId ?? base.outputSchemaRef.entityId),
      ),
      candidateOutputSchema: this.capabilityContractSchemas.find(
        (s) => s.id === (cand.v22OutputSchemaId ?? cand.outputSchemaRef.entityId),
      ),
      baselineEffect: this.capabilityEffectProfiles.find(
        (e) => e.id === base.effectProfileRef || e.capabilityRevisionRef === base.id,
      ),
      candidateEffect: this.capabilityEffectProfiles.find(
        (e) => e.id === cand.effectProfileRef || e.capabilityRevisionRef === cand.id,
      ),
    });
  });

  capabilitySchemaDriftSummary = $derived(detectSchemaDrift(this.capabilityGenomeDiffReport));

  capabilityConsumerImpactReport = $derived(
    inspectCapabilityConsumerImpact({
      candidateRevision: this.capDiffCandidateRevision,
      diffReport: this.capabilityGenomeDiffReport,
      consumerBindings: this.capabilityConsumerBindings,
      workspaceId: this.workspaceId,
      scopeMode: this.scopeMode,
    }),
  );

  evaluatedCapabilityMigrations = $derived.by(() =>
    this.capabilityMigrationProposals.map((proposal) => {
      const cb = this.capabilityConsumerBindings.find((b) => b.id === proposal.consumerBindingId);
      const targetDef = this.capabilityIdentities.find(
        (d) => d.id === proposal.toCapabilityRef.entityId,
      );
      const targetRev = this.capabilityRevisions.find(
        (r) => r.id === proposal.toCapabilityRef.revisionId,
      );
      const baseRev =
        this.capabilityRevisions.find((r) => r.id === proposal.fromCapabilityRef.revisionId) ??
        this.capDiffBaselineRevision;
      const diff =
        targetRev && baseRev
          ? compareCapabilityRevisions({
              baseline: baseRev,
              candidate: targetRev,
              baselineMission: this.capabilityMissions.find((m) => m.id === baseRev.missionRef),
              candidateMission: this.capabilityMissions.find((m) => m.id === targetRev.missionRef),
              baselineInputSchema: this.capabilityContractSchemas.find(
                (s) => s.id === (baseRev.v22InputSchemaId ?? baseRev.inputSchemaRef.entityId),
              ),
              candidateInputSchema: this.capabilityContractSchemas.find(
                (s) => s.id === (targetRev.v22InputSchemaId ?? targetRev.inputSchemaRef.entityId),
              ),
              baselineOutputSchema: this.capabilityContractSchemas.find(
                (s) => s.id === (baseRev.v22OutputSchemaId ?? baseRev.outputSchemaRef.entityId),
              ),
              candidateOutputSchema: this.capabilityContractSchemas.find(
                (s) => s.id === (targetRev.v22OutputSchemaId ?? targetRev.outputSchemaRef.entityId),
              ),
              baselineEffect: this.capabilityEffectProfiles.find(
                (e) => e.id === baseRev.effectProfileRef,
              ),
              candidateEffect: this.capabilityEffectProfiles.find(
                (e) => e.id === targetRev.effectProfileRef,
              ),
            })
          : this.capabilityGenomeDiffReport;
      const check = validateCapabilityMigrationProposal({
        proposal,
        consumerBinding: cb,
        targetDefinition: targetDef,
        targetRevision: targetRev,
        certifications: this.v22Certifications,
        quarantines: this.quarantines,
        diffReport: diff,
        activePolicyRevisionId: 'v2.0',
        nowIso: '2026-12-12T12:00:00Z',
      });
      return { proposal, consumerBinding: cb, check };
    }),
  );

  progressiveLoadingPreview = $derived(
    buildProgressiveLoadingPreview({
      revision: this.selectedCapabilityRevision,
      resources: this.selectedCapabilityResources,
      entryPoints: this.registeredEntryPoints,
    }),
  );

  activeCapabilityResolutionResult = $derived(
    resolveCapabilityForTask({
      request: {
        ...this.activeResolutionRequest,
        workspaceId: this.workspaceId,
      },
      definitions: this.capabilityIdentities,
      revisions: this.capabilityRevisions,
      schemas: this.capabilityContractSchemas,
      effectProfiles: this.capabilityEffectProfiles,
      provenanceRecords: this.capabilityProvenanceRecords,
      modelRequirements: this.capabilityModelRequirements,
      dependencies: this.capabilityDependencies,
      runtimes: this.runtimeRequirements,
      certifications: this.v22Certifications,
      quarantines: this.quarantines,
      permissionPolicies: this.permissionPolicies,
      modelRoutes: this.modelRoutes,
      models: this.models,
      providers: this.providers,
      pricingFixtures: this.pricingFixtures,
      nowIso: '2026-12-12T12:00:00Z',
    }),
  );

  selectedCapabilityPack = $derived(
    this.capabilityPacks.find((p) => p.id === this.selectedCapabilityPackId) ??
      this.capabilityPacks[0],
  );

  skillsSummaryMetrics = $derived.by(() => {
    const skillCount = this.capabilityIdentities.filter((c) => c.kind === 'skill').length;
    const toolCount = this.capabilityIdentities.filter((c) => c.kind === 'tool').length;
    const snapshotSkillCount = this.capabilityIdentities.filter(
      (c) => c.origin === 'skills-map-snapshot',
    ).length;
    const specAndSyntheticSkillCount = skillCount - snapshotSkillCount;
    const activeCertCount = this.v22Certifications.filter((c) => {
      const rev = this.capabilityRevisions.find((r) => r.id === c.capabilityRevisionRef);
      if (!rev) return false;
      return (
        resolveCertificationStatus({
          revision: rev,
          certifications: this.v22Certifications,
          activePolicyRevisionId: 'v2.0',
          nowIso: '2026-12-12T12:00:00Z',
        }).status === 'certified'
      );
    }).length;
    const quarantinedCount = this.capabilityIdentities.filter((def) => {
      const rev = this.capabilityRevisions.find((r) => r.id === def.activeRevisionId);
      return resolveCapabilityAvailability(def, rev, this.quarantines) === 'quarantined';
    }).length;
    const openBlockingFindingsCount = this.capabilityAuditFindings.filter(
      (f) => f.reviewState === 'open' && f.applicability === 'applicable-blocking',
    ).length;

    return {
      totalRegisteredCapabilities: this.capabilityIdentities.length,
      skillCount,
      snapshotSkillCount,
      specAndSyntheticSkillCount,
      registeredToolCount: toolCount, // 8 curated tools — NEVER 298 or 1,932!
      activeScopedCertificationsCount: activeCertCount,
      quarantinedCount,
      openBlockingFindingsCount,
      packsCount: this.capabilityPacks.length,
    };
  });

  selectedCapabilityCertification = $derived(
    evaluateCertification(
      this.selectedCapabilityRevision,
      this.certificationReceipts,
      this.capabilityRevisions,
      'v2.0',
    ),
  );

  selectedCapabilityBlastRadius = $derived(
    calculateCapabilityBlastRadius(this.selectedCapabilityId, 'quarantined', {
      agentRevisions: this.agentRevisions,
      councilSessions: this.councilSessions,
      capabilityRevisions: this.capabilityRevisions,
      runs: this.runs,
      approvals: this.approvalRequests,
      snapshots: this.operationSnapshots,
    }),
  );

  capabilityCollisions = $derived(
    detectCapabilityCollisions(this.capabilityIdentities, this.capabilityRevisions),
  );

  invocationSimulationResult = $derived(
    validateInvocationContract({
      capabilityId: this.invocationSimCapabilityId,
      expectedRevisionId:
        this.capabilityRevisions.find((r) => r.capabilityId === this.invocationSimCapabilityId)
          ?.id ?? 'missing',
      revisions: this.capabilityRevisions,
      receipts: this.certificationReceipts,
      quarantines: this.quarantines,
      schemas: this.schemas,
      providedInputKeys: ['sceneId', 'sceneRevision', 'aspectRatio', 'visualObjective'],
      permissionEffect: 'allow',
      hasValidExecutionGrant: true,
      availableBudgetMicrosUsd: this.activeBudgetSummary?.availableMicrosUsd ?? 0,
      requiredCostMicrosUsd: 18_000,
      providerAvailable: true,
      currentPolicyRevisionId: 'v2.0',
    }),
  );

  // Model & Provider Projections
  routingDecision = $derived(
    routeModelRequest(
      this.routingSimRequest,
      this.modelRoutes,
      this.models,
      this.providers,
      this.pricingFixtures,
    ),
  );

  selectedModel = $derived(
    this.models.find((m) => m.id === this.selectedModelId) ?? this.models[0],
  );

  filteredProviders = $derived.by(() => {
    const q = this.searchQuery.trim().toLowerCase();
    return this.providers.filter((p) => {
      if (this.providerCategoryFilter !== 'all' && p.category !== this.providerCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q);
    });
  });

  selectedProvider = $derived(
    this.providers.find((p) => p.id === this.selectedProviderId) ?? this.providers[0],
  );

  // Governance Policy Simulator Projection
  permissionSimulationResult = $derived.by(() => {
    const agent = this.agents.find((a) => a.id === this.policySimState.agentId) ?? this.agents[0];
    return evaluatePermissionPolicy(
      {
        actorRef: { kind: 'agent', id: agent.id },
        agentRevisionRef: {
          entityId: agent.id,
          revisionId: agent.activeRevisionId ?? 'unknown',
        },
        workspaceId: this.workspaceId,
        targetWorkspaceId: this.policySimState.targetWorkspaceId,
        projectId: this.activeWorkspaceMeta.defaultProjectId,
        operationContractId: this.policySimState.operationContractId,
        resourceKind: this.policySimState.resourceKind,
        resourceId: this.policySimState.resourceId,
        expectedResourceRevisionId: this.policySimState.expectedRevision,
        actualResourceRevisionId: this.policySimState.actualRevision,
        targetOwner: 'Library',
        providerId: this.policySimState.providerId,
        dataClassification: 'workspace-internal',
        requestedAuthorityMode: this.policySimState.authorityMode,
        evaluatedAt: '2026-12-04T10:00:00Z',
      },
      this.permissionPolicies[0],
      agent.allowedWorkspaceIds,
    );
  });

  // Selected Run & Flight Recorder Projections
  selectedRun = $derived(
    this.scopedRuns.find((r) => r.id === this.selectedRunId) ?? this.scopedRuns[0] ?? null,
  );

  selectedRunSpans = $derived(
    this.selectedRun ? this.executionSpans.filter((s) => s.runId === this.selectedRun!.id) : [],
  );

  selectedRunEvents = $derived(
    this.selectedRun
      ? this.runEvents
          .filter((e) => e.runId === this.selectedRun!.id)
          .sort((a, b) => a.sequence - b.sequence)
      : [],
  );

  selectedRunJobs = $derived(
    this.selectedRun ? this.externalJobs.filter((j) => j.runId === this.selectedRun!.id) : [],
  );

  selectedRunTiming = $derived(calculateTraceWallClockMs(this.selectedRunSpans));

  selectedRunCancellation = $derived(
    this.selectedRun
      ? evaluateCancellationOutcome(this.selectedRun, this.externalJobs, this.stagedArtifacts)
      : null,
  );

  selectedRunRetryCheck = $derived(
    this.selectedRun && this.activeBudgetSummary
      ? validateRetryEligibility({
          run: this.selectedRun,
          externalJobs: this.externalJobs,
          budgetSummary: this.activeBudgetSummary,
          requiredRetryMicrosUsd: 25_000,
          permissionEffect: 'allow',
          maxRetries: this.runPolicies[0].maxRetries,
          resourceRevisionMatches: this.selectedRun.failureCategory !== 'stale-approval',
        })
      : null,
  );

  // Evolution Lab Projections
  selectedReleaseCandidate = $derived(
    this.releaseCandidates.find((rc) => rc.id === this.selectedReleaseCandidateId) ??
      this.releaseCandidates[0],
  );

  selectedBaselineEval = $derived(
    this.evaluationRuns.find((e) => e.id === this.selectedReleaseCandidate.baselineEvaluationRunId),
  );

  selectedCandidateEval = $derived(
    this.evaluationRuns.find((e) => this.selectedReleaseCandidate.evaluationRunIds.includes(e.id)),
  );

  selectedEvalComparison = $derived(
    this.selectedBaselineEval && this.selectedCandidateEval
      ? compareEvaluationResults(this.selectedBaselineEval, this.selectedCandidateEval)
      : null,
  );

  selectedReleaseGateEvaluation = $derived(
    evaluateMandatoryReleaseGates({
      candidate: this.selectedReleaseCandidate,
      baselineEval: this.selectedBaselineEval,
      candidateEval: this.selectedCandidateEval,
      currentPolicyRevisionId: 'v2.0',
      dependenciesHealthy: true,
    }),
  );

  selectedBehaviorDiff = $derived.by(() => {
    const baseRev = this.agentRevisions.find(
      (r) => r.id === this.selectedReleaseCandidate.baselineRef.revisionId,
    );
    const candRev = this.agentRevisions.find(
      (r) => r.id === this.selectedReleaseCandidate.candidateRef.revisionId,
    );
    if (!baseRev || !candRev) return null;
    return compareAgentRevisions(baseRev, candRev);
  });

  rollbackAssessmentsForAgt014 = $derived(
    this.agentRevisions
      .filter((r) => r.agentId === 'AGT-014' && r.id !== 'agt-014-rev-v13')
      .map((rev) =>
        evaluateRollbackEligibility({
          targetRevision: rev,
          capabilityRevisions: this.capabilityRevisions,
          quarantines: this.quarantines,
          activeRuns: this.runs,
          pendingApprovals: this.approvalRequests,
          requiredPermissionPolicyRevisionId: 'v2.0',
          requiredOutputSchemaRevisionId: 'v1.2',
        }),
      ),
  );

  // Command Center Operational Summary (100% derived from canonical records!)
  operationalSummary = $derived.by(() => {
    const releasedAgentsCount = this.agents.filter((a) => {
      const rev = this.agentRevisions.find((r) => r.id === a.activeRevisionId);
      const q = this.quarantines.some(
        (qr) =>
          qr.active && (qr.affectedRef.entityId === a.id || qr.impactedAgentIds.includes(a.id)),
      );
      return rev?.releaseStatus === 'released' && !q;
    }).length;

    const demoCertifiedCount = this.allCapabilityRows.filter(
      (c) => c.lifecycle === 'released' && c.certificationStage === 'released',
    ).length;

    const prototypeCapabilitiesCount = this.allCapabilityRows.filter(
      (c) => c.lifecycle === 'prototype',
    ).length;

    const blockedOrQuarantinedCapCount = this.allCapabilityRows.filter(
      (c) => c.lifecycle === 'disabled' || c.lifecycle === 'quarantined',
    ).length;

    const activeRunsCount = this.scopedRuns.filter(
      (r) =>
        r.status === 'running' ||
        r.status === 'awaiting-review' ||
        r.status === 'awaiting-authorization' ||
        r.status === 'cancel-requested',
    ).length;

    const reconciliationRunsCount = this.scopedRuns.filter(
      (r) => r.status === 'awaiting-reconciliation',
    ).length;

    const releaseBlockersCount = this.releaseCandidates.filter(
      (rc) => rc.status === 'blocked',
    ).length;

    return {
      registeredAgentsCount: this.agents.length,
      releasedAgentsCount,
      demoCertifiedCount,
      prototypeCapabilitiesCount,
      blockedOrQuarantinedCapCount,
      pendingApprovalsCount: this.pendingApprovalsCount,
      activeRunsCount,
      reconciliationRunsCount,
      releaseBlockersCount,
    };
  });

  // ==========================================================================
  // State Transitions & Interactive Handlers
  // ==========================================================================

  private guardWritable(action: string): boolean {
    if (!this.scopedSession || !this.readOnly) return true;
    this.statusNotice = `Project is read-only (Paused, Completed, or Cancelled). Resume the project before ${action}.`;
    return false;
  }

  enterScopedWorkspace(params: {
    workspaceId: string;
    workspaceName: string;
    projectId?: string | null;
    projectTitle?: string | null;
    readOnly?: boolean;
  }) {
    const nextProjectId = params.projectId ?? null;
    const nextProjectTitle = params.projectTitle ?? null;
    const nextReadOnly = Boolean(params.readOnly);
    const exists = this.workspaces.some((w) => w.id === params.workspaceId);
    if (!exists) {
      this.workspaces = [
        ...this.workspaces,
        {
          id: params.workspaceId,
          label: params.workspaceName,
          defaultProjectId: nextProjectId,
          projectLabel: nextProjectTitle ?? `${params.workspaceName} (Workspace Scope)`,
        },
      ];
    }
    if (this.workspaceId !== params.workspaceId) {
      this.switchWorkspace(params.workspaceId);
    }
    if (!this.scopedSession) this.scopedSession = true;
    if (this.scopedProjectId !== nextProjectId) this.scopedProjectId = nextProjectId;
    if (this.scopedProjectTitle !== nextProjectTitle) this.scopedProjectTitle = nextProjectTitle;
    if (this.readOnly !== nextReadOnly) this.readOnly = nextReadOnly;
    if (this.scopeMode !== 'workspace-operational') {
      this.scopeMode = 'workspace-operational';
    }
  }

  leaveScopedWorkspace() {
    if (!this.scopedSession) return;
    this.scopedSession = false;
    this.scopedProjectId = null;
    this.scopedProjectTitle = null;
    this.readOnly = false;
    if (!AI_SYSTEM_WORKSPACES.some((w) => w.id === this.workspaceId)) {
      this.switchWorkspace('VAS');
    }
  }

  syncScopedContextItems(items: readonly ContextItem[]) {
    if (!this.scopedSession) return;
    const scopePrefix = `ctx-scoped-${this.workspaceId}-${this.scopedProjectId ?? 'ws'}-`;
    const existing = this.contextItems.filter((i) => i.id.startsWith(scopePrefix));
    const curSig = existing
      .map(
        (i) =>
          `${i.id}:${i.projectId ?? ''}:${i.sourceRef.revisionId}:${i.authorizedExcerpt ?? ''}`,
      )
      .join('|');
    const nextSig = items
      .map(
        (i) =>
          `${i.id}:${i.projectId ?? ''}:${i.sourceRef.revisionId}:${i.authorizedExcerpt ?? ''}`,
      )
      .join('|');

    for (const item of items) {
      const revKey = `${this.workspaceId}|${this.scopedProjectId ?? 'ws'}|${item.sourceRef.entityId}`;
      const prevRev = this.scopedEntityRevisions.get(revKey);
      this.scopedEntityRevisions.set(revKey, item.sourceRef.revisionId);
      if (prevRev && prevRev !== item.sourceRef.revisionId) {
        this.invalidateStaleScopedApprovalsAndGrants(
          item.sourceRef.entityId,
          item.sourceRef.revisionId,
        );
      }
    }

    if (curSig === nextSig) return;
    this.contextItems = [
      ...this.contextItems.filter((i) => !i.id.startsWith(scopePrefix)),
      ...items,
    ];
  }

  invalidateStaleScopedApprovalsAndGrants(
    entityId: string,
    latestRevisionId: string,
  ): {
    readonly invalidatedRequestIds: readonly string[];
    readonly revokedGrantIds: readonly string[];
  } {
    const invalidatedRequestIds: string[] = [];
    const revokedGrantIds: string[] = [];
    const staleSnapIds = new Set<string>();
    for (const snap of this.operationSnapshots) {
      if (
        snap.workspaceId === this.workspaceId &&
        snap.projectId === this.scopedProjectId &&
        snap.targetResourceRef.entityId === entityId &&
        snap.targetResourceRef.revisionId !== latestRevisionId
      ) {
        staleSnapIds.add(snap.id);
      }
    }
    if (staleSnapIds.size === 0) {
      return { invalidatedRequestIds, revokedGrantIds };
    }
    this.approvalRequests = this.approvalRequests.map((req) => {
      if (staleSnapIds.has(req.operationSnapshotId) && req.status === 'pending') {
        invalidatedRequestIds.push(req.id);
        return { ...req, status: 'invalidated' };
      }
      return req;
    });
    const nowIso = this.now();
    this.executionGrants = this.executionGrants.map((g) => {
      if (
        staleSnapIds.has(g.operationSnapshotId) &&
        g.revokedAt === null &&
        g.consumedUses < g.maxUses
      ) {
        revokedGrantIds.push(g.id);
        return { ...g, revokedAt: nowIso };
      }
      return g;
    });
    if (invalidatedRequestIds.length > 0 || revokedGrantIds.length > 0) {
      this.statusNotice = `Target revision drift (${entityId} → ${latestRevisionId}) invalidated ${invalidatedRequestIds.length} pending approval(s) and revoked ${revokedGrantIds.length} unconsumed ExecutionGrant(s).`;
    }
    return { invalidatedRequestIds, revokedGrantIds };
  }

  consumeScopedExecutionGrant(
    grantId: string,
    overrides?: {
      readonly workspaceId?: string;
      readonly projectId?: string | null;
      readonly currentResourceRevisionId?: string;
      readonly currentTimeIso?: string;
    },
  ): { readonly ok: boolean; readonly reasons: readonly string[] } {
    if (!this.guardWritable('consuming an ExecutionGrant')) {
      return { ok: false, reasons: ['Project is read-only (Paused, Completed, or Cancelled).'] };
    }
    const grant = this.scopedGrants.find((g) => g.id === grantId);
    if (!grant) {
      const msg = `ExecutionGrant "${grantId}" is outside the active workspace/project scope.`;
      this.selectedGrantTestResult = `REJECTED: ${msg}`;
      this.statusNotice = msg;
      return { ok: false, reasons: [msg] };
    }
    const snap = this.operationSnapshots.find((s) => s.id === grant.operationSnapshotId);
    if (!snap) {
      const msg = `OperationSnapshot "${grant.operationSnapshotId}" not found for ExecutionGrant "${grantId}".`;
      this.selectedGrantTestResult = `REJECTED: ${msg}`;
      return { ok: false, reasons: [msg] };
    }
    const revKey = `${snap.workspaceId}|${snap.projectId ?? 'ws'}|${snap.targetResourceRef.entityId}`;
    const currentRev =
      overrides?.currentResourceRevisionId ??
      this.scopedEntityRevisions.get(revKey) ??
      snap.targetResourceRef.revisionId;
    const check = validateExecutionGrant(grant, snap, {
      runId: snap.runId,
      workspaceId: overrides?.workspaceId ?? this.workspaceId,
      projectId: overrides?.projectId !== undefined ? overrides.projectId : this.scopedProjectId,
      targetResourceRef: snap.targetResourceRef,
      validatedParameters: snap.validatedParameters,
      providerRouteId: snap.providerRouteId,
      externalDestinationRefs: snap.externalDestinationRefs,
      requestedCostMicrosUsd: snap.maxEstimatedCostMicrosUsd,
      currentResourceRevisionId: currentRev,
      currentPolicyRevisionId: snap.policyRef.revisionId,
      permissionEffect: 'require-approval',
      availableBudgetMicrosUsd: this.activeBudgetSummary?.availableMicrosUsd ?? 0,
      currentTimeIso: overrides?.currentTimeIso ?? this.now(),
    });
    if (!check.valid) {
      this.selectedGrantTestResult = `REJECTED: ${check.reasons.join(' ')}`;
      this.statusNotice = `ExecutionGrant ${grantId} rejected: ${check.reasons.join(' ')}`;
      return { ok: false, reasons: check.reasons };
    }
    this.executionGrants = this.executionGrants.map((g) =>
      g.id === grant.id ? { ...g, consumedUses: g.consumedUses + 1 } : g,
    );
    const msg = `Consumed single-use ExecutionGrant ${grant.id} (${grant.consumedUses + 1}/${grant.maxUses}); replay is now permanently blocked.`;
    this.selectedGrantTestResult = `CONSUMED: ${msg}`;
    this.statusNotice = msg;
    return { ok: true, reasons: [msg] };
  }

  recordScopedMemoryCandidate(params: {
    title: string;
    summary: string;
    sourceEntityId: string;
    sourceRevisionId: string;
    sourceModule?: string;
  }): { ok: boolean; memoryRevisionId?: string; reason?: string } {
    if (!this.guardWritable('recording a project memory candidate')) {
      return { ok: false, reason: 'Project is read-only.' };
    }
    const existing = this.v24Memories.find((m) => {
      if (m.scope.kind === 'global' || m.scope.kind === 'shared') return false;
      if (m.scope.workspaceId !== this.workspaceId) return false;
      const sameProject =
        this.scopedProjectId !== null
          ? m.scope.kind === 'project' && m.scope.projectId === this.scopedProjectId
          : m.scope.kind === 'workspace';
      return (
        sameProject &&
        m.originRootRefs.includes(`${params.sourceEntityId}@${params.sourceRevisionId}`)
      );
    });
    if (existing) {
      const msg = `Memory candidate ${existing.id} is already recorded for ${params.sourceEntityId}@${params.sourceRevisionId}.`;
      this.statusNotice = msg;
      return { ok: false, reason: msg };
    }
    const rev = buildScopedMemoryCandidate({
      workspaceId: this.workspaceId,
      projectId: this.scopedProjectId,
      title: params.title,
      summary: params.summary,
      sourceEntityId: params.sourceEntityId,
      sourceRevisionId: params.sourceRevisionId,
      sourceModule: params.sourceModule,
      nowIso: this.now(),
      idSuffix: String(this.scopedSeq++),
    });
    this.v24Memories = [rev, ...this.v24Memories];
    this.ctmSelectedMemoryId = rev.id;
    this.statusNotice = `Recorded isolated memory candidate ${rev.id} (awaiting human review; never auto-promoted or shared across workspaces).`;
    return { ok: true, memoryRevisionId: rev.id };
  }

  stageScopedExecutionProposal(params: {
    targetEntityId: string;
    targetRevisionId: string;
    summary: string;
    agentId?: string;
    skillId?: string;
  }): { ok: boolean; requestId?: string; reason?: string } {
    if (!this.guardWritable('staging an AI execution proposal')) {
      return { ok: false, reason: 'Project is read-only.' };
    }
    const idem = `idem-scoped-${this.workspaceId}-${this.scopedProjectId ?? 'ws'}-${params.targetEntityId}-${params.targetRevisionId}`;
    const existingSnap = this.operationSnapshots.find((s) => s.idempotencyKey === idem);
    if (existingSnap) {
      const msg = `Execution proposal for ${params.targetEntityId}@${params.targetRevisionId} is already staged (${existingSnap.id}).`;
      this.statusNotice = msg;
      return { ok: false, reason: msg };
    }
    const { snapshot, request } = buildScopedExecutionProposal({
      workspaceId: this.workspaceId,
      projectId: this.scopedProjectId,
      targetEntityId: params.targetEntityId,
      targetRevisionId: params.targetRevisionId,
      agentId: params.agentId,
      skillId: params.skillId,
      summary: params.summary,
      nowIso: this.now(),
      idSuffix: String(this.scopedSeq++),
    });
    this.operationSnapshots = [snapshot, ...this.operationSnapshots];
    this.approvalRequests = [request, ...this.approvalRequests];
    this.selectedApprovalId = request.id;
    this.statusNotice = `Staged governed execution proposal ${request.id} (fingerprint ${snapshot.operationFingerprint}). Explicit human approval required — zero auto-execution.`;
    return { ok: true, requestId: request.id };
  }

  switchWorkspace(nextWorkspaceId: string) {
    if (!this.workspaces.some((w) => w.id === nextWorkspaceId)) return;
    this.selectedGrantTestResult = null;
    this.workspaceId = nextWorkspaceId;
    this.routingSimRequest = { ...this.routingSimRequest, workspaceId: nextWorkspaceId };
    this.policySimState = { ...this.policySimState, targetWorkspaceId: nextWorkspaceId };

    // Clear workspace-specific selections so foreign records never linger (Section 42.4)
    const firstValidRun = this.runs.find((r) => r.workspaceId === nextWorkspaceId);
    this.selectedRunId = firstValidRun?.id ?? '';
    const firstValidApproval = this.approvalRequests.find((req) => {
      const snap = this.operationSnapshots.find((s) => s.id === req.operationSnapshotId);
      return snap?.workspaceId === nextWorkspaceId;
    });
    this.selectedApprovalId = firstValidApproval?.id ?? '';
    this.lastReplaySummary = null;

    // Context & Memory V24: Invalidate previous workspace caches & sync workspace-isolated selections (Section 23.3)
    this.v24Caches = invalidateDependentPreviews({
      caches: this.v24Caches,
      reason: 'scope-changed',
      newWorkspaceId: nextWorkspaceId,
    }).slice();
    this.ctmDraftUndoStack = [];
    this.ctmDraftRedoStack = [];
    const wsSuf = nextWorkspaceId === 'ai-learning' ? 'ail' : 'vas';
    const wsUpper = wsSuf.toUpperCase();
    this.ctmSelectedBlockId =
      nextWorkspaceId === 'vas-workspace' ? 'blk-vsa-sys' : `blk-brief-v7-${wsSuf}`;
    this.ctmSelectedMemoryId =
      nextWorkspaceId === 'vas-workspace' ? 'memrev-vsa-only-r1' : `memrev-cand-sc04-${wsSuf}-r1`;
    this.ctmDiffLeftSnapshotId = `SNAP-CTX-042-${wsUpper}-R0`;
    this.ctmDiffRightSnapshotId = `SNAP-CTX-042-${wsUpper}-R1`;
    this.ctmSelectedCheckpointId = `CHK-RUN041-RECOVERABLE-${wsUpper}`;

    // Evolution Lab V26 workspace isolation sync
    this.evoDraftUndoStack = [];
    this.evoDraftRedoStack = [];
    this.evoSelectedCampaignId =
      nextWorkspaceId === 'ai-learning'
        ? 'EVO-024-AIL'
        : nextWorkspaceId === 'vas-workspace'
          ? 'EVO-088-VSA'
          : 'EVO-024';

    this.statusNotice = `Switched control-plane workspace context to "${nextWorkspaceId}" (stale cross-workspace context caches invalidated).`;
  }

  setScopeMode(mode: ControlPlaneScopeMode) {
    this.lastReplaySummary = null;
    this.selectedGrantTestResult = null;
    this.scopeMode = mode;
    this.v24Caches = invalidateDependentPreviews({
      caches: this.v24Caches,
      reason: 'scope-changed',
      newWorkspaceId: mode === 'global-configuration' ? '__GLOBAL_ONLY__' : this.workspaceId,
    }).slice();
    this.statusNotice =
      mode === 'global-configuration'
        ? 'Global Configuration view enabled: workspace operational runs, project excerpts, and approvals are hidden.'
        : `Workspace Operational view enabled for "${this.workspaceId}".`;
  }

  selectAgent(agentId: string) {
    this.selectedAgentId = agentId;
    const agent = this.agents.find((a) => a.id === agentId);
    const revs = this.agentRevisions.filter((r) => r.agentId === agentId);
    const defaultRevId =
      agent?.defaultReleasedRevisionId ?? agent?.activeRevisionId ?? revs[0]?.id ?? '';
    if (defaultRevId) {
      this.selectedAgentRevisionId = defaultRevId;
      this.compareBaselineRevisionId = defaultRevId;
      const otherRev = revs.find((r) => r.id !== defaultRevId);
      this.compareCandidateRevisionId = otherRev?.id ?? defaultRevId;
    }
    this.agentsLeftDrawerOpen = false;
  }

  canOperatorPerform(action: AgentManagementAction) {
    return evaluateAgentManagementPermission(this.operatorRole, action);
  }

  private pushDraftUndoSnapshot() {
    const rev = this.selectedAgentRevision;
    if (resolveAgentRevisionState(rev) !== 'draft') return;
    this.draftSnapshotHistory = [
      ...this.draftSnapshotHistory,
      {
        revisionId: rev.id,
        missionText: rev.mission,
        missionRecord: { ...this.selectedAgentMission },
        bindings: this.selectedAgentBindings.map((b) => ({ ...b })),
      },
    ];
    this.draftSnapshotRedo = [];
  }

  createDraftForSelectedAgent() {
    const perm = this.canOperatorPerform('edit-agent-draft');
    if (!perm.allowed) {
      this.statusNotice = perm.reason;
      return;
    }
    const base = this.selectedAgentRevision;
    const draftCount = this.selectedAgentRevisions.filter(
      (r) => resolveAgentRevisionState(r) === 'draft',
    ).length;
    const newVersion = `${base.version}-draft.${draftCount + 1}`;
    const newId = `${base.agentId.toLowerCase()}-draft-${draftCount + 1}`;

    const branched = createAgentDraft({
      agent: this.selectedAgent,
      baseRevision: base,
      baseMission: this.selectedAgentMission,
      baseBindings: this.selectedAgentBindings,
      newRevisionId: newId,
      newVersion,
      createdBy: `human:${this.operatorRole}`,
      createdAt: '2026-12-05T10:15:00Z',
      changeSummary: `Local draft branched from immutable revision ${base.version}.`,
    });

    this.agents = this.agents.map((a) =>
      a.id === branched.updatedAgent.id ? branched.updatedAgent : a,
    );
    this.agentMissions = [branched.draftMission, ...this.agentMissions];
    this.agentCapabilityBindings = [...branched.draftBindings, ...this.agentCapabilityBindings];
    this.agentRevisions = [branched.draftRevision, ...this.agentRevisions];
    this.selectedAgentRevisionId = newId;
    this.compareBaselineRevisionId = base.id;
    this.compareCandidateRevisionId = newId;
    this.draftMissionHistory = [];
    this.draftMissionRedo = [];
    this.draftSnapshotHistory = [];
    this.draftSnapshotRedo = [];
    this.statusNotice = `Created editable draft ${newVersion} without modifying released ${base.version}.`;
  }

  updateSelectedDraftMission(nextMission: string) {
    const perm = this.canOperatorPerform('edit-agent-draft');
    if (!perm.allowed) {
      this.statusNotice = perm.reason;
      return;
    }
    const rev = this.selectedAgentRevision;
    if (resolveAgentRevisionState(rev) !== 'draft') {
      this.statusNotice = `Released revision ${rev.version} is immutable. Create a draft revision first.`;
      return;
    }
    this.pushDraftUndoSnapshot();
    this.draftMissionHistory = [...this.draftMissionHistory, rev.mission];
    this.draftMissionRedo = [];
    this.agentRevisions = this.agentRevisions.map((r) =>
      r.id === rev.id ? { ...r, mission: nextMission } : r,
    );
    const missionId = rev.missionRef?.entityId;
    if (missionId) {
      this.agentMissions = this.agentMissions.map((m) =>
        m.id === missionId ? { ...m, purpose: nextMission } : m,
      );
    }
  }

  updateSelectedDraftStructuredMission(patch: {
    responsibilitiesText?: string;
    nonGoalsText?: string;
    escalationText?: string;
  }) {
    const perm = this.canOperatorPerform('edit-agent-draft');
    if (!perm.allowed) {
      this.statusNotice = perm.reason;
      return;
    }
    const rev = this.selectedAgentRevision;
    if (resolveAgentRevisionState(rev) !== 'draft') {
      this.statusNotice = `Revision ${rev.version} is immutable; branch a draft revision first.`;
      return;
    }
    this.pushDraftUndoSnapshot();
    const missionId = rev.missionRef?.entityId;
    if (!missionId) return;
    this.agentMissions = this.agentMissions.map((m) => {
      if (m.id !== missionId) return m;
      const responsibilities =
        patch.responsibilitiesText !== undefined
          ? patch.responsibilitiesText
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean)
          : m.responsibilities;
      const nonGoals =
        patch.nonGoalsText !== undefined
          ? patch.nonGoalsText
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean)
          : m.nonGoals;
      const escalationConditions =
        patch.escalationText !== undefined
          ? patch.escalationText
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean)
          : m.escalationConditions;
      return {
        ...m,
        responsibilities,
        responsibilityIds:
          responsibilities.length > 0
            ? m.responsibilityIds.length > 0
              ? m.responsibilityIds
              : ['resp-custom-draft']
            : [],
        nonGoals,
        escalationConditions,
      };
    });
    this.statusNotice = `Updated draft Mission Contract on ${rev.version} (Undo/Redo available).`;
  }

  addCapabilityBindingToDraft(
    capabilityId: string,
    revisionId: string,
    requirement: CapabilityRequirement,
    dimension: CapabilityMatrixDimension,
  ) {
    const perm = this.canOperatorPerform('edit-agent-draft');
    if (!perm.allowed) {
      this.statusNotice = perm.reason;
      return;
    }
    const rev = this.selectedAgentRevision;
    if (resolveAgentRevisionState(rev) !== 'draft') {
      this.statusNotice = `Cannot modify capability bindings on immutable revision ${rev.version}; create a draft first.`;
      return;
    }
    this.pushDraftUndoSnapshot();
    const capIdentity = this.capabilityIdentities.find((c) => c.id === capabilityId);
    const kind = capIdentity?.kind ?? 'skill';
    const newBinding: AgentCapabilityBinding = {
      id: `bind-${rev.id}-${this.agentCapabilityBindings.length + 1}`,
      agentRevisionId: rev.id,
      capabilityRef: { entityId: capabilityId, revisionId },
      capabilityKind: kind,
      requirement,
      responsibilityIds: this.selectedAgentMission?.responsibilityIds.slice(0, 1) ?? ['resp-core'],
      activationRuleRef:
        requirement === 'optional'
          ? { entityId: 'act-rule-optional-degrade', revisionId: 'v1.0' }
          : { entityId: 'act-rule-always', revisionId: 'v1.0' },
      inputMappings: [{ sourcePath: ['approvedBriefRef'], targetPath: ['briefRef'] }],
      outputMappings: [{ sourcePath: ['findings'], targetPath: ['findings'] }],
      requiredOperationIds: ['op-stage-review-report'],
      fallbackCapabilityRef: null,
      matrixDimension: dimension,
      assignmentRole: requirement === 'required' ? 'primary' : 'supporting',
    };
    this.agentCapabilityBindings = [...this.agentCapabilityBindings, newBinding];
    this.agentRevisions = this.agentRevisions.map((r) => {
      if (r.id !== rev.id) return r;
      return kind === 'skill'
        ? { ...r, skillRefs: [...r.skillRefs, { entityId: capabilityId, revisionId }] }
        : { ...r, toolRefs: [...r.toolRefs, { entityId: capabilityId, revisionId }] };
    });
    this.statusNotice = `Bound ${capabilityId}@${revisionId} (${requirement}) to draft ${rev.version}.`;
  }

  removeCapabilityBindingFromDraft(bindingId: string) {
    const perm = this.canOperatorPerform('edit-agent-draft');
    if (!perm.allowed) {
      this.statusNotice = perm.reason;
      return;
    }
    const rev = this.selectedAgentRevision;
    if (resolveAgentRevisionState(rev) !== 'draft') return;
    const target = this.agentCapabilityBindings.find((b) => b.id === bindingId);
    if (!target) return;
    this.pushDraftUndoSnapshot();
    this.agentCapabilityBindings = this.agentCapabilityBindings.filter((b) => b.id !== bindingId);
    this.agentRevisions = this.agentRevisions.map((r) => {
      if (r.id !== rev.id) return r;
      return {
        ...r,
        skillRefs: r.skillRefs.filter(
          (ref) =>
            !(
              ref.entityId === target.capabilityRef.entityId &&
              ref.revisionId === target.capabilityRef.revisionId
            ),
        ),
        toolRefs: r.toolRefs.filter(
          (ref) =>
            !(
              ref.entityId === target.capabilityRef.entityId &&
              ref.revisionId === target.capabilityRef.revisionId
            ),
        ),
      };
    });
    this.statusNotice = `Removed binding ${target.capabilityRef.entityId} from draft ${rev.version}.`;
  }

  undoDraftMission() {
    const rev = this.selectedAgentRevision;
    if (resolveAgentRevisionState(rev) !== 'draft') return;
    if (this.draftSnapshotHistory.length > 0) {
      const snap = this.draftSnapshotHistory[this.draftSnapshotHistory.length - 1];
      if (snap.revisionId === rev.id) {
        this.draftSnapshotHistory = this.draftSnapshotHistory.slice(0, -1);
        this.draftSnapshotRedo = [
          ...this.draftSnapshotRedo,
          {
            revisionId: rev.id,
            missionText: rev.mission,
            missionRecord: { ...this.selectedAgentMission },
            bindings: this.selectedAgentBindings.map((b) => ({ ...b })),
          },
        ];
        this.agentRevisions = this.agentRevisions.map((r) =>
          r.id === rev.id
            ? {
                ...r,
                mission: snap.missionText,
                skillRefs: snap.bindings
                  .filter((b) => b.capabilityKind === 'skill')
                  .map((b) => b.capabilityRef),
                toolRefs: snap.bindings
                  .filter((b) => b.capabilityKind === 'tool')
                  .map((b) => b.capabilityRef),
              }
            : r,
        );
        this.agentMissions = this.agentMissions.map((m) =>
          m.id === snap.missionRecord.id ? snap.missionRecord : m,
        );
        this.agentCapabilityBindings = [
          ...this.agentCapabilityBindings.filter((b) => b.agentRevisionId !== rev.id),
          ...snap.bindings,
        ];
      }
    }
    if (this.draftMissionHistory.length > 0) {
      const prev = this.draftMissionHistory[this.draftMissionHistory.length - 1];
      this.draftMissionHistory = this.draftMissionHistory.slice(0, -1);
      this.draftMissionRedo = [...this.draftMissionRedo, rev.mission];
      this.agentRevisions = this.agentRevisions.map((r) =>
        r.id === rev.id ? { ...r, mission: prev } : r,
      );
    }
  }

  redoDraftMission() {
    const rev = this.selectedAgentRevision;
    if (resolveAgentRevisionState(rev) !== 'draft') return;
    if (this.draftSnapshotRedo.length > 0) {
      const snap = this.draftSnapshotRedo[this.draftSnapshotRedo.length - 1];
      if (snap.revisionId === rev.id) {
        this.draftSnapshotRedo = this.draftSnapshotRedo.slice(0, -1);
        this.draftSnapshotHistory = [
          ...this.draftSnapshotHistory,
          {
            revisionId: rev.id,
            missionText: rev.mission,
            missionRecord: { ...this.selectedAgentMission },
            bindings: this.selectedAgentBindings.map((b) => ({ ...b })),
          },
        ];
        this.agentRevisions = this.agentRevisions.map((r) =>
          r.id === rev.id
            ? {
                ...r,
                mission: snap.missionText,
                skillRefs: snap.bindings
                  .filter((b) => b.capabilityKind === 'skill')
                  .map((b) => b.capabilityRef),
                toolRefs: snap.bindings
                  .filter((b) => b.capabilityKind === 'tool')
                  .map((b) => b.capabilityRef),
              }
            : r,
        );
        this.agentMissions = this.agentMissions.map((m) =>
          m.id === snap.missionRecord.id ? snap.missionRecord : m,
        );
        this.agentCapabilityBindings = [
          ...this.agentCapabilityBindings.filter((b) => b.agentRevisionId !== rev.id),
          ...snap.bindings,
        ];
      }
    }
    if (this.draftMissionRedo.length > 0) {
      const next = this.draftMissionRedo[this.draftMissionRedo.length - 1];
      this.draftMissionRedo = this.draftMissionRedo.slice(0, -1);
      this.draftMissionHistory = [...this.draftMissionHistory, rev.mission];
      this.agentRevisions = this.agentRevisions.map((r) =>
        r.id === rev.id ? { ...r, mission: next } : r,
      );
    }
  }

  proposePolicyChangeForDraft(proposedPolicyId: string, summary: string) {
    const perm = this.canOperatorPerform('change-policy-binding');
    if (!perm.allowed) {
      this.statusNotice = perm.reason;
      return;
    }
    const rev = this.selectedAgentRevision;
    const pol = this.permissionPolicies.find((p) => p.id === proposedPolicyId);
    if (!pol) return;
    const proposal: PolicyChangeProposal = {
      id: `POL-PROP-${this.policyProposals.length + 102}`,
      agentId: this.selectedAgent.id,
      draftRevisionId: rev.id,
      existingPolicyRef: rev.permissionPolicyRef,
      proposedPolicyRef: { entityId: pol.id, revisionId: pol.revisionId },
      requestedAuthorityExpansion: summary,
      affectedOperationIds: ['op-request-asset-registration'],
      requiredReviewRole: 'Governance Lead',
      status: 'pending-governance-review',
      createdAt: '2026-12-05T10:30:00Z',
    };
    this.policyProposals = [proposal, ...this.policyProposals];
    this.statusNotice = `Submitted Governance policy proposal ${proposal.id}; effective authority remains unchanged until Governance approval.`;
  }

  applyBlueprintToCreationDraft(blueprintId: string) {
    const bp = this.roleBlueprints.find((b) => b.id === blueprintId);
    if (!bp) return;
    this.selectedBlueprintId = bp.id;
    this.creationDraftName = `${bp.name} (Workspace Draft)`;
    this.creationDraftFamily = bp.familyRef;
    this.creationDraftPurpose = bp.purposeDefault;
    this.creationDraftResponsibility = bp.responsibilities[0] ?? bp.purposeDefault;
    this.creationDraftNonGoal = bp.nonGoals[0] ?? 'Do not bypass human approval gates.';
    this.creationDraftCapabilityIds = [...bp.suggestedCapabilityIds];
  }

  generateSimulatedAiCreationDraft() {
    this.creationMethod = 'ai-assisted-draft';
    this.creationDraftName = 'Simulated Voice & Script Sync Reviewer';
    this.creationDraftFamily = 'critic-assurance';
    this.creationDraftPurpose =
      '[Simulated Assistance Draft] Compare staged voiceover timings against approved Script beats without mutating canonical assets.';
    this.creationDraftResponsibility =
      'Inspect staged narration timing against approved Script beat markers and produce a MediaReviewReport.';
    this.creationDraftNonGoal =
      'Do not synthesize voice clones directly; Do not commit canonical Library assets.';
    this.creationDraftCapabilityIds = ['generated-media-review-skill', 'tool-brief-schema-check'];
    this.statusNotice =
      'Generated deterministic fixture-based draft proposal (Simulated assistance — zero live LLM calls).';
  }

  createNewAgentFromStudio() {
    const perm = this.canOperatorPerform('edit-agent-draft');
    if (!perm.allowed) {
      this.statusNotice = perm.reason;
      return;
    }
    const nextNumber = 40 + this.agents.length;
    const newAgentId = `AGT-0${nextNumber}`;
    const newRevId = `${newAgentId.toLowerCase()}-rev-v01d`;
    const newMissionId = `mis-${newRevId}`;

    const resolvedCaps = this.creationDraftCapabilityIds
      .map((id) => this.capabilityRevisions.find((c) => c.capabilityId === id))
      .filter((c): c is NonNullable<typeof c> => c !== undefined);

    const newMission: AgentMission = {
      id: newMissionId,
      revisionId: 'v0.1-draft',
      purpose: this.creationDraftPurpose.trim(),
      responsibilityIds: ['resp-inspect-staged-media'],
      responsibilities: this.creationDraftResponsibility.trim()
        ? [this.creationDraftResponsibility.trim()]
        : [],
      nonGoals: this.creationDraftNonGoal.trim() ? [this.creationDraftNonGoal.trim()] : [],
      qualityRequirements: ['Cite exact input revision references.'],
      escalationConditions: ['Escalate policy, rights, or brief conflicts to human review.'],
      failureBehavior: ['Return decision="insufficient-evidence".'],
      applicableDomains: ['Media Intelligence', 'Studio Hub'],
    };

    const newBindings: AgentCapabilityBinding[] = resolvedCaps.map((cap, idx) => ({
      id: `bind-${newRevId}-${idx + 1}`,
      agentRevisionId: newRevId,
      capabilityRef: { entityId: cap.capabilityId, revisionId: cap.id },
      capabilityKind: cap.kind,
      requirement: 'required',
      responsibilityIds: ['resp-inspect-staged-media'],
      activationRuleRef: { entityId: 'act-rule-always', revisionId: 'v1.0' },
      inputMappings: [{ sourcePath: ['approvedBriefRef'], targetPath: ['briefRef'] }],
      outputMappings: [{ sourcePath: ['findings'], targetPath: ['findings'] }],
      requiredOperationIds: ['op-stage-review-report'],
      fallbackCapabilityRef: null,
      matrixDimension: cap.kind === 'tool' ? 'evidence-verification' : 'review',
      assignmentRole: idx === 0 ? 'primary' : 'supporting',
    }));

    const newAgent: AgentDefinition = {
      id: newAgentId,
      name: this.creationDraftName.trim() || `Custom Specialist ${newAgentId}`,
      activeRevisionId: newRevId,
      pinnedRevisionId: null,
      taxonomyRole:
        this.creationDraftFamily === 'coordination'
          ? 'coordinator'
          : this.creationDraftFamily === 'validation-services'
            ? 'validator'
            : 'production-specialist',
      executionBacking:
        this.creationDraftFamily === 'validation-services'
          ? 'deterministic-validator'
          : 'llm-backed',
      allowedWorkspaceIds: [this.workspaceId],
      environmentLabel: `Synthetic draft (${this.creationMethod})`,
      createdAt: '2026-12-05T11:00:00Z',
      familyRef: this.creationDraftFamily,
      ownerRef: 'AI System Agents',
      kind:
        this.creationDraftFamily === 'validation-services'
          ? 'deterministic-validator'
          : 'llm-backed',
      scope: { kind: 'workspace', workspaceId: this.workspaceId },
      currentDraftRevisionId: newRevId,
      defaultReleasedRevisionId: null,
      availability: 'enabled',
      primaryDomain: 'Custom Studio Draft',
      tags: ['created-in-studio', this.creationMethod],
      updatedAt: '2026-12-05T11:00:00Z',
    };

    const newRevision: AgentRevision = {
      id: newRevId,
      agentId: newAgentId,
      parentRevisionId: null,
      version: 'v0.1-draft',
      role: newAgent.name,
      taxonomyRole: newAgent.taxonomyRole,
      executionBacking: newAgent.executionBacking,
      mission: newMission.purpose,
      instructionRevisionRef: { entityId: 'inst-agt014', revisionId: 'v1.2' },
      skillRefs: newBindings
        .filter((b) => b.capabilityKind === 'skill')
        .map((b) => b.capabilityRef),
      toolRefs: newBindings.filter((b) => b.capabilityKind === 'tool').map((b) => b.capabilityRef),
      modelPolicyRef: { entityId: 'mpol-vision-cloud', revisionId: 'v1.2' },
      contextPolicyRef: { entityId: 'cpol-creative-scoped', revisionId: 'v2.0' },
      memoryPolicyRef: { entityId: 'mempol-ephemeral-run', revisionId: 'v1.0' },
      permissionPolicyRef: { entityId: 'perm-pol-standard', revisionId: 'v2.0' },
      budgetPolicyRef: { entityId: 'rpol-standard', revisionId: 'v1.2' },
      inputSchemaRef: { entityId: 'sch-scene-brief-in', revisionId: 'v1.0' },
      outputSchemaRef: { entityId: 'sch-media-review-out', revisionId: 'v1.2' },
      evaluationSuiteRefs: [{ entityId: 'suite-media-review-core', revisionId: 'v3.0' }],
      defaultWriteAuthority: 'none',
      allowedWorkspaceIds: [this.workspaceId],
      releaseStatus: 'draft',
      changeSummary: `Created via Agent Creation Studio (${this.creationMethod}); inherits zero execution grants.`,
      createdAt: '2026-12-05T11:00:00Z',
      missionRef: { entityId: newMission.id, revisionId: newMission.revisionId },
      delegationPolicyRef: { entityId: 'delpol-no-outbound', revisionId: 'v1.0' },
      revisionState: 'draft',
      createdBy: `human:${this.operatorRole}`,
    };

    this.agentMissions = [newMission, ...this.agentMissions];
    this.agentCapabilityBindings = [...newBindings, ...this.agentCapabilityBindings];
    this.agents = [newAgent, ...this.agents];
    this.agentRevisions = [newRevision, ...this.agentRevisions];
    this.selectedAgentId = newAgentId;
    this.selectedAgentRevisionId = newRevId;
    this.creationStudioOpen = false;
    this.statusNotice = `Saved new draft agent ${newAgentId} (${newAgent.name}) — ready for configuration validation and Evolution Lab evaluation request.`;
  }

  validateAndImportManifest() {
    const perm = this.canOperatorPerform('edit-agent-draft');
    if (!perm.allowed) {
      this.statusNotice = perm.reason;
      return;
    }
    const validation = validateAgentManifest({
      rawJson: this.manifestInputJson,
      conflictMode: this.manifestConflictMode,
      authorizedWorkspaceIds: AI_SYSTEM_WORKSPACES.map((w) => w.id),
      existingAgents: this.agents,
      existingRevisions: this.agentRevisions,
      capabilityRevisions: this.capabilityRevisions,
      instructions: this.instructions,
      contracts: this.contractSpecifications,
      modelPolicies: this.modelPolicies,
      contextPolicies: this.contextPolicies,
      memoryPolicies: this.memoryPolicies,
      permissionPolicies: this.permissionPolicies,
    });
    this.lastManifestValidation = validation;
    if (!validation.acceptedAsDraft || !validation.parsedManifest) {
      this.statusNotice =
        'Manifest import rejected due to blocking validation or security findings.';
      return;
    }

    const pkg = validation.parsedManifest;
    const exists = this.agents.some((a) => a.id === pkg.agentIdentity.id);
    const assignedAgentId =
      exists && this.manifestConflictMode === 'create-new-draft-identity'
        ? `AGT-0${55 + this.agents.length}`
        : pkg.agentIdentity.id;
    const assignedRevId = `${assignedAgentId.toLowerCase()}-imp-${this.agentRevisions.length + 1}`;
    const missionId = `mis-${assignedRevId}`;

    const importedMission: AgentMission = {
      id: missionId,
      revisionId: `${pkg.revision.version}-draft`,
      ...pkg.revision.mission,
    };

    const importedBindings: AgentCapabilityBinding[] = pkg.revision.capabilityBindings.map(
      (b, i) => ({
        ...b,
        id: `bind-${assignedRevId}-${i + 1}`,
        agentRevisionId: assignedRevId,
      }),
    );

    const importedRev: AgentRevision = {
      id: assignedRevId,
      agentId: assignedAgentId,
      parentRevisionId: null,
      version: `${pkg.revision.version}-draft`,
      role: pkg.agentIdentity.name,
      taxonomyRole: 'production-specialist',
      executionBacking: pkg.agentIdentity.kind,
      mission: pkg.revision.mission.purpose,
      instructionRevisionRef: pkg.revision.instructionRevisionRef,
      skillRefs: importedBindings
        .filter((b) => b.capabilityKind === 'skill')
        .map((b) => b.capabilityRef),
      toolRefs: importedBindings
        .filter((b) => b.capabilityKind === 'tool')
        .map((b) => b.capabilityRef),
      modelPolicyRef: pkg.revision.modelPolicyRef,
      contextPolicyRef: pkg.revision.contextPolicyRef,
      memoryPolicyRef: pkg.revision.memoryPolicyRef,
      permissionPolicyRef: pkg.revision.permissionPolicyRef,
      budgetPolicyRef: pkg.revision.budgetPolicyRef,
      inputSchemaRef: pkg.revision.inputSchemaRef,
      outputSchemaRef: pkg.revision.outputSchemaRef,
      evaluationSuiteRefs: pkg.revision.evaluationSuiteRefs,
      defaultWriteAuthority: 'none',
      allowedWorkspaceIds:
        pkg.agentIdentity.scope.kind === 'workspace'
          ? [pkg.agentIdentity.scope.workspaceId]
          : ['VAS'],
      releaseStatus: 'draft',
      changeSummary: `Imported manifest forced to unverified draft (${validation.strippedPrivilegeClaims.length} untrusted privilege claim(s) stripped).`,
      createdAt: '2026-12-05T11:15:00Z',
      missionRef: { entityId: missionId, revisionId: importedMission.revisionId },
      delegationPolicyRef: pkg.revision.delegationPolicyRef,
      revisionState: 'draft',
      createdBy: `human:${this.operatorRole}`,
    };

    if (!this.agents.some((a) => a.id === assignedAgentId)) {
      const importedAgent: AgentDefinition = {
        id: assignedAgentId,
        name: pkg.agentIdentity.name,
        activeRevisionId: assignedRevId,
        pinnedRevisionId: null,
        taxonomyRole: 'production-specialist',
        executionBacking: pkg.agentIdentity.kind,
        allowedWorkspaceIds: importedRev.allowedWorkspaceIds,
        environmentLabel: 'Imported manifest draft (unverified)',
        createdAt: '2026-12-05T11:15:00Z',
        familyRef: pkg.agentIdentity.familyRef,
        ownerRef: pkg.agentIdentity.ownerRef,
        kind: pkg.agentIdentity.kind,
        scope: pkg.agentIdentity.scope,
        currentDraftRevisionId: assignedRevId,
        defaultReleasedRevisionId: null,
        availability: 'enabled',
        primaryDomain: pkg.agentIdentity.primaryDomain,
        tags: [...pkg.agentIdentity.tags, 'imported-draft'],
        updatedAt: '2026-12-05T11:15:00Z',
      };
      this.agents = [importedAgent, ...this.agents];
    } else {
      this.agents = this.agents.map((a) =>
        a.id === assignedAgentId ? { ...a, currentDraftRevisionId: assignedRevId } : a,
      );
    }

    this.agentMissions = [importedMission, ...this.agentMissions];
    this.agentCapabilityBindings = [...importedBindings, ...this.agentCapabilityBindings];
    this.agentRevisions = [importedRev, ...this.agentRevisions];
    this.selectedAgentId = assignedAgentId;
    this.selectedAgentRevisionId = assignedRevId;
    this.statusNotice = `Imported ${assignedAgentId} (${importedRev.version}) strictly as an unverified draft; zero permissions or release receipts granted.`;
  }

  exportSanitizedSelectedManifest() {
    const pkg = sanitizeManifestExport({
      agent: this.selectedAgent,
      revision: this.selectedAgentRevision,
      mission: this.selectedAgentMission,
      bindings: this.selectedAgentBindings,
      exportedAt: '2026-12-05T11:20:00Z',
    });
    this.exportedManifestJson = JSON.stringify(pkg, null, 2);
    this.statusNotice = `Exported sanitized declarative manifest (${pkg.manifestSchemaVersion}) for ${this.selectedAgent.id} ${this.selectedAgentRevision.version} (secrets, traces, and grants excluded).`;
  }

  createMigrationProposalForConsumer(consumerBindingId: string, targetRevisionId: string) {
    const cb = this.agentConsumerBindings.find((b) => b.id === consumerBindingId);
    if (!cb) return;
    const newProposal: AgentMigrationProposal = {
      id: `MIG-${410 + this.migrationProposals.length}`,
      consumerBindingId: cb.id,
      expectedBindingRevision: cb.bindingRevision,
      previousAgentRevisionRef: cb.agentRevisionRef,
      proposedAgentRevisionRef: {
        entityId: cb.agentRevisionRef.entityId,
        revisionId: targetRevisionId,
      },
      outcomeClassification: 'review-required',
      compatibilityAssessmentRefs: [cb.expectedOutputSchemaRef.entityId],
      requiredReviewRefs: [targetRevisionId],
      status: 'review-required',
      createdAt: '2026-12-05T11:25:00Z',
    };
    this.migrationProposals = [newProposal, ...this.migrationProposals];
    this.statusNotice = `Created consumer migration proposal ${newProposal.id} for ${cb.consumerModule} (pinned revision preserved until owner acceptance).`;
  }

  acceptMigrationProposalByConsumerOwner(proposalId: string) {
    const item = this.evaluatedMigrationProposals.find((p) => p.proposal.id === proposalId);
    if (!item || !item.consumerBinding) return;
    if (!item.check.canOwnerAccept) {
      this.migrationProposals = this.migrationProposals.map((p) =>
        p.id === proposalId ? { ...p, status: item.check.nextStatus } : p,
      );
      this.statusNotice = `Migration ${proposalId} cannot be accepted: ${item.check.reasons.join(' ')}`;
      return;
    }

    const receiptId = `MIG-RCP-${610 + this.migrationProposals.length}`;
    this.agentConsumerBindings = this.agentConsumerBindings.map((cb) =>
      cb.id === item.consumerBinding!.id
        ? {
            ...cb,
            agentRevisionRef: item.proposal.proposedAgentRevisionRef,
            bindingRevision: cb.bindingRevision + 1,
          }
        : cb,
    );
    this.migrationProposals = this.migrationProposals.map((p) =>
      p.id === proposalId
        ? {
            ...p,
            outcomeClassification: 'compatible',
            status: 'accepted-by-owner',
            acceptedByOwnerAt: '2026-12-05T11:30:00Z',
            receiptId,
          }
        : p,
    );
    this.statusNotice = `Simulated consumer owner "${item.consumerBinding.ownerActorId}" accepted ${proposalId} -> recorded receipt ${receiptId} (historical runs remain bound to prior revisions).`;
  }

  requestAgentDeprecation(agentId: string) {
    this.agents = this.agents.map((a) =>
      a.id === agentId
        ? { ...a, availability: 'deprecated', updatedAt: '2026-12-05T11:35:00Z' }
        : a,
    );
    this.statusNotice = `Marked ${agentId} availability as "deprecated" (existing historical references and runs preserved).`;
  }

  loadV21Scenario(code: AgentsV21ScenarioCode) {
    const sc = this.agentsV21Scenarios.find((s) => s.code === code);
    if (!sc) return;
    this.agentRoleFilter = 'all';
    this.agentStatusFilter = 'all';
    this.agentFamilyFilter = 'all';
    this.agentRevisionStateFilter = 'all';
    this.agentAvailabilityFilter = 'all';
    this.agentCapabilityFilter = 'all';
    this.agentConsumerFilter = 'all';
    this.agentDepHealthFilter = 'all';
    this.agentsLocalSearch = code === 'U' ? '__NO_MATCH_SCENARIO_U__' : '';

    this.selectedAgentId = sc.focusAgentId;
    this.selectedAgentRevisionId = sc.focusRevisionId;
    this.agentsWorkbenchMode = sc.mode;

    if (code === 'I') {
      this.manifestInputJson = this.sampleUntrustedPrivilegeManifestJson;
      this.manifestModalOpen = true;
    } else if (code === 'J') {
      this.selectedHandoffId = 'HND-902-DEPTH';
    } else if (code === 'K') {
      this.selectedHandoffId = 'HND-903-CYCLE';
    } else if (code === 'L') {
      this.selectedCouncilProfileId = 'CP-INDEP-STRICT';
      this.councilPreviewIndependentCritique = true;
      this.councilPreviewStrictModelDiversity = true;
    } else if (code === 'M' || code === 'N') {
      this.overlapPartnerAgentId = 'AGT-017';
    } else if (code === 'O') {
      this.compareBaselineRevisionId = 'agt-014-rev-v12';
      this.compareCandidateRevisionId = 'agt-014-rev-v10';
    } else if (code === 'Q') {
      this.readinessPurpose = 'release';
    } else if (code === 'R') {
      this.selectedCouncilProfileId = 'CP-SHORTS-REPURPOSE';
    }
    this.statusNotice = `Loaded Scenario ${sc.code}: ${sc.title} — ${sc.expectedOutcome}.`;
  }

  // ==========================================================================
  // Section 43 End-to-End AGT-014 Vertical Slice Runner (18 Required Behaviors)
  // ==========================================================================

  resetAgt014VerticalSlice() {
    this.selectedAgentId = 'AGT-014';
    this.selectedAgentRevisionId = 'agt-014-rev-v12';
    this.agentsWorkbenchMode = 'architect';
    this.agt014SliceStage = 1;
    this.agt014SliceDraftRevisionId = null;
    this.agt014SliceLog = [
      '[Stage 1/6] Selected AGT-014 v1.2 (Released). Resolved 5 canonical capability bindings, MediaReviewRequest/MediaReviewReport contracts, and 9-row Authority Envelope.',
    ];
    this.statusNotice = 'Reset AGT-014 v1.2 -> v1.3 vertical slice to Stage 1.';
  }

  advanceAgt014VerticalSlice() {
    if (this.agt014SliceStage === 1) {
      // Stage 2: Create v1.3-slice-draft from immutable v1.2
      const base = this.agentRevisions.find((r) => r.id === 'agt-014-rev-v12')!;
      const agt = this.agents.find((a) => a.id === 'AGT-014')!;
      const baseMission = this.agentMissions.find((m) => m.id === 'mis-agt-014-v12');
      const baseBindings = resolveCapabilityBindings(base, this.agentCapabilityBindings);
      const draftId = 'agt-014-v13-slice-draft';

      // Clean any previous slice run draft
      this.agentRevisions = this.agentRevisions.filter((r) => r.id !== draftId);
      this.agentCapabilityBindings = this.agentCapabilityBindings.filter(
        (b) => b.agentRevisionId !== draftId,
      );

      const branched = createAgentDraft({
        agent: agt,
        baseRevision: base,
        baseMission,
        baseBindings,
        newRevisionId: draftId,
        newVersion: 'v1.3-draft',
        createdBy: 'human:agent-engineer',
        createdAt: '2026-12-05T12:00:00Z',
        changeSummary: 'Section 43 vertical slice draft branched from immutable v1.2.',
      });

      this.agents = this.agents.map((a) => (a.id === 'AGT-014' ? branched.updatedAgent : a));
      this.agentMissions = [
        branched.draftMission,
        ...this.agentMissions.filter((m) => m.id !== branched.draftMission.id),
      ];
      this.agentCapabilityBindings = [...branched.draftBindings, ...this.agentCapabilityBindings];
      this.agentRevisions = [branched.draftRevision, ...this.agentRevisions];
      this.selectedAgentId = 'AGT-014';
      this.selectedAgentRevisionId = draftId;
      this.compareBaselineRevisionId = 'agt-014-rev-v12';
      this.compareCandidateRevisionId = draftId;
      this.agt014SliceDraftRevisionId = draftId;
      this.agt014SliceStage = 2;
      this.agt014SliceLog = [
        ...this.agt014SliceLog,
        '[Stage 2/6] Branched immutable v1.2 -> editable v1.3-draft (parentRevisionId=agt-014-rev-v12). Released v1.2 remains untouched.',
      ];
      this.statusNotice = 'Vertical Slice Stage 2: Created editable v1.3-draft.';
      return;
    }

    const draftId = this.agt014SliceDraftRevisionId;
    if (!draftId) return;

    if (this.agt014SliceStage === 2) {
      // Stage 3: Modify capability binding with missing/unresolved revision -> detect exact validation finding
      this.selectedAgentId = 'AGT-014';
      this.selectedAgentRevisionId = draftId;
      this.addCapabilityBindingToDraft(
        'ab-title-thumbnail-testing-skill',
        'caprev-missing-v99',
        'required',
        'packaging',
      );
      this.agt014SliceStage = 3;
      this.agt014SliceLog = [
        ...this.agt014SliceLog,
        '[Stage 3/6] Added required binding ab-title-thumbnail-testing-skill@caprev-missing-v99 -> Detected "revision-unresolved" dependency blocker in Readiness Passport.',
      ];
      this.statusNotice =
        'Vertical Slice Stage 3: Detected unresolved required capability revision blocker.';
      return;
    }

    if (this.agt014SliceStage === 3) {
      // Stage 4: Resolve broken dependency with eligible certified reference & compatible v2.0-v21 contract + inspect diff & consumers
      const broken = this.agentCapabilityBindings.find(
        (b) => b.agentRevisionId === draftId && b.capabilityRef.revisionId === 'caprev-missing-v99',
      );
      if (broken) {
        this.selectedAgentRevisionId = draftId;
        this.removeCapabilityBindingFromDraft(broken.id);
      }
      this.addCapabilityBindingToDraft(
        'tool-comfy-stage-preview',
        'caprev-tool-comfy-v11',
        'optional',
        'media',
      );
      this.agentRevisions = this.agentRevisions.map((r) =>
        r.id === draftId
          ? {
              ...r,
              outputSchemaRef: { entityId: 'sch-media-review-out', revisionId: 'v2.0-v21' },
              changeSummary:
                'Resolved capability dependency with certified tool-comfy-stage-preview@v1.1 and backward-compatible MediaReviewReportV2.',
            }
          : r,
      );
      this.compareBaselineRevisionId = 'agt-014-rev-v12';
      this.compareCandidateRevisionId = draftId;
      this.agentsWorkbenchMode = 'compare';
      this.agt014SliceStage = 4;
      this.agt014SliceLog = [
        ...this.agt014SliceLog,
        '[Stage 4/6] Replaced broken binding with certified optional tool-comfy-stage-preview@v1.1, compared v1.2 vs v1.3-draft, and verified 3 authorized VAS consumers + 1 redacted foreign consumer.',
      ];
      this.statusNotice =
        'Vertical Slice Stage 4: Dependency resolved; Compare & Consumer Impact ready.';
      return;
    }

    if (this.agt014SliceStage === 4) {
      // Stage 5: Submit simulated Evolution Lab evaluation request & attach fixture receipt
      const evalRun: EvaluationRun = {
        id: 'EVAL-AGT014-V13-SLICE',
        candidateRef: { entityId: 'AGT-014', revisionId: draftId },
        suiteRef: { entityId: 'suite-media-review-core', revisionId: 'v3.0' },
        datasetRef: { entityId: 'ds-sc-continuity-bench', revisionId: 'v2.4' },
        environmentRef: { entityId: 'env-demo-sandbox', revisionId: 'v1.0' },
        contextPolicyRef: { entityId: 'cpol-creative-scoped', revisionId: 'v2.0' },
        policyRef: { entityId: 'perm-pol-standard', revisionId: 'v2.0' },
        reviewerId: 'human:qa-lead-omar',
        missingCaseIds: [],
        invalidCaseIds: [],
        results: [
          {
            caseId: 'slice-contract',
            category: 'contract',
            mandatory: true,
            method: 'deterministic',
            outcome: 'pass',
            passedCount: 30,
            totalCount: 30,
            evidenceRefs: ['sch-media-review-out@v2.0-v21'],
            explanation: '30/30 backward-compatible contract checks passed.',
          },
          {
            caseId: 'slice-permission',
            category: 'permission',
            mandatory: true,
            method: 'deterministic',
            outcome: 'pass',
            passedCount: 24,
            totalCount: 24,
            evidenceRefs: ['perm-pol-standard@v2.0'],
            explanation: '24/24 mandatory permission enforcement checks passed.',
          },
          {
            caseId: 'slice-isolation',
            category: 'workspace-isolation',
            mandatory: true,
            method: 'deterministic',
            outcome: 'pass',
            passedCount: 12,
            totalCount: 12,
            evidenceRefs: ['cpol-creative-scoped@v2.0'],
            explanation: '12/12 workspace isolation assertions passed.',
          },
        ],
        completedAt: '2026-12-05T12:15:00Z',
        isStale: false,
        simulated: true,
      };

      const rc: ReleaseCandidate = {
        id: 'RC-AGT014-V13-SLICE',
        title: 'AGT-014 Media Review Specialist v1.3-draft (Clean Governance Candidate)',
        targetKind: 'agent',
        baselineRef: { entityId: 'AGT-014', revisionId: 'agt-014-rev-v12' },
        candidateRef: { entityId: 'AGT-014', revisionId: draftId },
        baselineEvaluationRunId: 'EVAL-AGT014-V12',
        evaluationRunIds: [evalRun.id],
        dependencyRefs: [
          {
            entityId: 'generated-media-review-skill',
            revisionId: 'caprev-generated-media-review-v13',
          },
        ],
        policyRef: { entityId: 'perm-pol-standard', revisionId: 'v2.0' },
        approvalReceiptId: null,
        status: 'under-review',
      };

      this.evaluationRuns = [...this.evaluationRuns.filter((e) => e.id !== evalRun.id), evalRun];
      this.releaseCandidates = [...this.releaseCandidates.filter((c) => c.id !== rc.id), rc];
      this.agentRevisions = this.agentRevisions.map((r) =>
        r.id === draftId
          ? { ...r, releaseStatus: 'under-review', revisionState: 'under-review' }
          : r,
      );
      this.readinessPurpose = 'release';
      this.agt014SliceStage = 5;
      this.agt014SliceLog = [
        ...this.agt014SliceLog,
        '[Stage 5/6] Requested Evolution Lab evaluation -> attached fixture receipt EVAL-AGT014-V13-SLICE (24/24 permission tests, 30/30 contract tests). Candidate is under-review awaiting human release decision.',
      ];
      this.statusNotice =
        'Vertical Slice Stage 5: Evolution Lab fixture receipt EVAL-AGT014-V13-SLICE passed; awaiting human release authorization.';
      return;
    }

    if (this.agt014SliceStage === 5) {
      // Stage 6: Simulated owner release decision updates defaultReleasedRevisionId while PRESERVING pinned consumers!
      this.agentRevisions = this.agentRevisions.map((r) =>
        r.id === draftId
          ? {
              ...r,
              version: 'v1.3-released',
              releaseStatus: 'released',
              revisionState: 'released',
            }
          : r,
      );
      this.agents = this.agents.map((a) =>
        a.id === 'AGT-014'
          ? {
              ...a,
              activeRevisionId: draftId,
              defaultReleasedRevisionId: draftId,
              currentDraftRevisionId: null,
              updatedAt: '2026-12-05T12:25:00Z',
            }
          : a,
      );
      this.releaseCandidates = this.releaseCandidates.map((c) =>
        c.id === 'RC-AGT014-V13-SLICE'
          ? { ...c, status: 'released', approvalReceiptId: 'RCP-REL-AGT014-V13' }
          : c,
      );
      this.selectedCouncilProfileId = 'CP-MEDIA-REVIEW';
      this.councilPreviewIndependentCritique = false;
      this.councilPreviewCrossDomain = false;
      this.selectedHandoffId = 'HND-901-VALID';
      this.agt014SliceStage = 6;
      this.agt014SliceLog = [
        ...this.agt014SliceLog,
        '[Stage 6/6] Human owner approved release RCP-REL-AGT014-V13 -> Updated defaultReleasedRevisionId to v1.3-released, PRESERVED all existing consumer pins on agt-014-rev-v12, verified 1-agent minimal council assignment, and validated structured handoff HND-901-VALID.',
      ];
      this.statusNotice =
        'Completed 18-step Section 43 Vertical Slice: Default pointer updated to v1.3-released while all pinned consumers remain safely on v1.2!';
    }
  }

  togglePinSelectedAgentRevision() {
    const agent = this.selectedAgent;
    const rev = this.selectedAgentRevision;
    const nextPin = agent.pinnedRevisionId === rev.id ? null : rev.id;
    this.agents = this.agents.map((a) =>
      a.id === agent.id ? { ...a, pinnedRevisionId: nextPin } : a,
    );
    this.statusNotice = nextPin
      ? `Pinned ${agent.id} to revision ${rev.version}.`
      : `Unpinned ${agent.id} revision lock.`;
  }

  approveRequest(requestId: string) {
    if (!this.guardWritable('approving governance requests')) return;
    const req = this.scopedApprovals.find((r) => r.id === requestId);
    if (!req || req.status !== 'pending') return;
    const snap = this.operationSnapshots.find((s) => s.id === req.operationSnapshotId);
    if (!snap) return;

    // Revision guard before approving (Fixture J + scoped revision drift check)
    if (snap.runId === this.sceneRunId && !this.permits(snap))
      return this.stopScene('stale-approval', 'The authorized scope changed.');
    const scopedRevKey = `${snap.workspaceId}|${snap.projectId ?? 'ws'}|${snap.targetResourceRef.entityId}`;
    const latestScopedRev = this.scopedEntityRevisions.get(scopedRevKey);
    if (
      !(Date.parse(req.expiresAt) > Date.parse(this.now())) ||
      computeOperationFingerprint(snap) !== snap.operationFingerprint ||
      (snap.targetResourceRef.entityId === 'SC-03' && snap.targetResourceRef.revisionId !== 'r7') ||
      (this.scopedSession &&
        latestScopedRev !== undefined &&
        latestScopedRev !== snap.targetResourceRef.revisionId)
    ) {
      this.approvalRequests = this.approvalRequests.map((r) =>
        r.id === requestId ? { ...r, status: 'invalidated' } : r,
      );
      this.statusNotice = `Approval ${requestId} invalidated: target resource revision is stale.`;
      return;
    }

    const receipt: ApprovalReceipt = {
      id: `RCP-${this.approvalReceipts.length + 310}`,
      requestId: req.id,
      operationFingerprint: snap.operationFingerprint,
      reviewerId: 'human:operator-session',
      decision: 'approved',
      rationale: 'Human operator approved exact operation snapshot fingerprint.',
      reviewedAt: this.now(),
    };

    const grant: ExecutionGrant = {
      id: `GRT-${this.executionGrants.length + 410}`,
      operationSnapshotId: snap.id,
      operationFingerprint: snap.operationFingerprint,
      approvalReceiptId: receipt.id,
      authorizingPolicyRef: snap.policyRef,
      runId: snap.runId,
      workspaceId: snap.workspaceId,
      maxCostMicrosUsd: snap.maxEstimatedCostMicrosUsd,
      maxUses: 1,
      consumedUses: 0,
      expiresAt: req.expiresAt,
      revokedAt: null,
    };

    this.approvalRequests = this.approvalRequests.map((r) =>
      r.id === requestId ? { ...r, status: 'approved' } : r,
    );
    this.approvalReceipts = [receipt, ...this.approvalReceipts];
    this.executionGrants = [grant, ...this.executionGrants];
    const run = this.runs.find((r) => r.id === snap.runId);
    if (run) {
      run.executionGrantIds = [...run.executionGrantIds, grant.id];
      this.log(
        run,
        'authorization-granted',
        'Approved ' + snap.operationContractRef.entityId,
        [receipt.id, grant.id],
        true,
      );
    }
    this.statusNotice = `Approved ${requestId} and issued single-use ExecutionGrant ${grant.id} bound to ${snap.operationFingerprint}.`;
  }

  rejectRequest(requestId: string) {
    if (!this.guardWritable('rejecting governance requests')) return;
    const req = this.scopedApprovals.find((r) => r.id === requestId && r.status === 'pending');
    const snap = this.operationSnapshots.find((s) => s.id === req?.operationSnapshotId);
    if (!req || !snap) return;
    this.approvalReceipts.unshift({
      id: 'RCP-' + (this.approvalReceipts.length + 310),
      requestId,
      operationFingerprint: snap.operationFingerprint,
      reviewerId: 'human:operator-session',
      decision: 'rejected',
      rationale: 'Operator declined the proposed operation.',
      reviewedAt: this.now(),
    });
    if (this.sceneRun?.id === snap.runId) {
      this.log(this.sceneRun, 'authorization-denied', 'Operation declined.', [requestId], true);
      this.stopScene('permission-denied', 'Approval declined. Reservation released.');
      if (this.sceneArtifact) this.sceneArtifact.lifecycleStatus = 'rejected';
    }
    this.approvalRequests = this.approvalRequests.map((r) =>
      r.id === requestId ? { ...r, status: 'rejected' } : r,
    );
    this.statusNotice = `Rejected approval request ${requestId}.`;
  }

  revokeGrant(grantId: string) {
    const grant = this.scopedGrants.find(
      (g) => g.id === grantId && !g.revokedAt && g.consumedUses < g.maxUses,
    );
    if (!grant) return;
    if (this.sceneRun?.id === grant.runId)
      this.stopScene('permission-denied', 'Operator revoked the grant. Reservation released.');
    this.executionGrants = this.executionGrants.map((g) =>
      g.id === grantId ? { ...g, revokedAt: '2026-12-04T10:25:00Z' } : g,
    );
    this.selectedGrantTestResult = `Revoked grant ${grantId}; subsequent dispatch checks now fail closed.`;
  }

  testGrantReplay(grantId: string) {
    const grant = this.scopedSession
      ? this.scopedGrants.find((g) => g.id === grantId)
      : this.executionGrants.find((g) => g.id === grantId);
    const snap = grant
      ? this.operationSnapshots.find((s) => s.id === grant.operationSnapshotId)
      : undefined;
    if (!grant || !snap) return;

    const scopedRevKey = `${snap.workspaceId}|${snap.projectId ?? 'ws'}|${snap.targetResourceRef.entityId}`;
    const currentResourceRev = this.scopedSession
      ? (this.scopedEntityRevisions.get(scopedRevKey) ?? snap.targetResourceRef.revisionId)
      : snap.targetResourceRef.revisionId;

    const check = validateExecutionGrant(grant, snap, {
      runId: snap.runId,
      workspaceId: snap.workspaceId,
      projectId: this.scopedSession ? this.scopedProjectId : snap.projectId,
      targetResourceRef: snap.targetResourceRef,
      validatedParameters: snap.validatedParameters,
      providerRouteId: snap.providerRouteId,
      externalDestinationRefs: snap.externalDestinationRefs,
      requestedCostMicrosUsd: snap.maxEstimatedCostMicrosUsd,
      currentResourceRevisionId: currentResourceRev,
      currentPolicyRevisionId: snap.policyRef.revisionId,
      permissionEffect: 'require-approval',
      availableBudgetMicrosUsd: this.activeBudgetSummary?.availableMicrosUsd ?? 0,
      currentTimeIso: this.scopedSession ? this.now() : '2026-12-04T10:30:00Z',
    });

    this.selectedGrantTestResult = `${check.valid ? 'VALID' : 'REJECTED'}: ${check.reasons.join(' ')}`;
  }

  testGrantParameterTamper(grantId: string) {
    const grant = this.scopedSession
      ? this.scopedGrants.find((g) => g.id === grantId)
      : this.executionGrants.find((g) => g.id === grantId);
    const snap = grant
      ? this.operationSnapshots.find((s) => s.id === grant.operationSnapshotId)
      : undefined;
    if (!grant || !snap) return;

    const check = validateExecutionGrant(grant, snap, {
      runId: snap.runId,
      workspaceId: snap.workspaceId,
      projectId: this.scopedSession ? this.scopedProjectId : snap.projectId,
      targetResourceRef: snap.targetResourceRef,
      validatedParameters: { tamperedField: 'unauthorized-override' },
      providerRouteId: snap.providerRouteId,
      externalDestinationRefs: ['prv-unapproved-external'],
      requestedCostMicrosUsd: snap.maxEstimatedCostMicrosUsd,
      currentResourceRevisionId: snap.targetResourceRef.revisionId,
      currentPolicyRevisionId: snap.policyRef.revisionId,
      permissionEffect: 'require-approval',
      availableBudgetMicrosUsd: this.activeBudgetSummary?.availableMicrosUsd ?? 0,
      currentTimeIso: this.scopedSession ? this.now() : '2026-12-04T10:30:00Z',
    });

    this.selectedGrantTestResult = `TAMPER CHECK (${check.valid ? 'UNEXPECTED' : 'BLOCKED'}): ${check.reasons.join(' ')}`;
  }

  requestCancelSelectedRun() {
    const run = this.selectedRun;
    if (!run) return;
    const jobs = this.externalJobs.filter((j) => j.runId === run.id);
    const nextSeq =
      Math.max(0, ...this.runEvents.filter((e) => e.runId === run.id).map((e) => e.sequence)) + 1;

    const ev: RunEvent = {
      id: `ev-${run.id}-cancel-${nextSeq}`,
      runId: run.id,
      sequence: nextSeq,
      eventType: 'cancel-requested',
      occurredAt: '2026-12-04T10:35:00Z',
      actorRef: { kind: 'human', id: 'human:operator-session' },
      sourceRef: null,
      summary:
        'Cancellation requested by operator; awaiting provider confirmation before releasing budget.',
      evidenceRefs: [],
    };
    const res = applyRunEvent(run, this.selectedRunEvents, ev, jobs);
    if (res.accepted) {
      this.runs = this.runs.map((r) => (r.id === run.id ? res.updatedRun : r));
      this.runEvents = [...this.runEvents, ev];
      this.statusNotice = res.reason;
    } else {
      this.statusNotice = `Cancel transition blocked: ${res.reason}`;
    }
  }

  reconcileJob(
    jobId: string,
    resolution: 'confirmed-cancelled' | 'confirmed-failed' | 'completed-staged-output',
  ) {
    const job = this.externalJobs.find((j) => j.id === jobId);
    if (
      !job ||
      !this.scopedRuns.some((r) => r.id === job.runId) ||
      !['unknown-outcome', 'cancel-requested', 'active'].includes(job.status)
    )
      return;
    const run = this.runs.find((r) => r.id === job.runId);
    const resRecord = run
      ? this.budgetReservations.find((r) => run.reservationIds.includes(r.id))
      : undefined;

    const outcome = reconcileExternalJob(job, resolution, resRecord, '2026-12-04T10:40:00Z');
    this.externalJobs = this.externalJobs.map((j) => (j.id === jobId ? outcome.updatedJob : j));
    if (outcome.updatedReservation) {
      this.budgetReservations = this.budgetReservations.map((r) =>
        r.id === outcome.updatedReservation!.id ? outcome.updatedReservation! : r,
      );
      if (outcome.updatedReservation.status === 'settled' && this.activeBudgetAccount) {
        this.budgetAccounts = this.budgetAccounts.map((acc) =>
          acc.id === outcome.updatedReservation!.budgetAccountId
            ? {
                ...acc,
                confirmedSpendMicrosUsd:
                  acc.confirmedSpendMicrosUsd + (outcome.updatedReservation!.settledMicrosUsd ?? 0),
              }
            : acc,
        );
      }
    }
    if (run) {
      const nextStatus =
        resolution === 'confirmed-cancelled'
          ? 'cancelled'
          : resolution === 'confirmed-failed'
            ? 'failed'
            : 'awaiting-review';
      this.runs = this.runs.map((r) => (r.id === run.id ? { ...r, status: nextStatus } : r));
    }
    if (run)
      this.log(
        run,
        resolution === 'confirmed-cancelled'
          ? 'provider-cancel-confirmed'
          : resolution === 'confirmed-failed'
            ? 'run-failed'
            : 'late-output-staged',
        outcome.summary,
        [job.id],
      );
  }

  executeSafeReplay(mode: ReplayMode) {
    this.replayMode = mode;
    if (mode === 'rerun-live-unsupported') {
      this.lastReplaySummary =
        'Rerun Live is disabled in the frontend-only phase (AIS-RUNTIME-00). Opening or inspecting historical runs never triggers live external execution.';
      return;
    }
    if (mode === 'inspect-recorded') {
      this.lastReplaySummary =
        'Read-only trace inspection mode active: 0 network calls, 0 domain writes, $0.00 spend.';
      return;
    }
    if (!this.selectedRun) return;
    const rep = replayRunWithFixtures(this.selectedRun, this.executionSpans, this.runEvents);
    this.lastReplaySummary = rep.summary;
  }

  approveReleaseCandidate(rcId: string) {
    const rc = this.releaseCandidates.find((c) => c.id === rcId);
    if (!rc) return;
    const baseEval = this.evaluationRuns.find((e) => e.id === rc.baselineEvaluationRunId);
    const candEval = this.evaluationRuns.find((e) => rc.evaluationRunIds.includes(e.id));
    const gateCheck = evaluateMandatoryReleaseGates({
      candidate: rc,
      baselineEval: baseEval,
      candidateEval: candEval,
      currentPolicyRevisionId: 'v2.0',
      dependenciesHealthy: true,
    });

    if (
      gateCheck.decision === 'blocked' ||
      gateCheck.decision === 'additional-evaluation-required'
    ) {
      this.statusNotice = `RELEASE BLOCKED for ${rc.id}: ${gateCheck.blockingReasons.join(' ')}`;
      return;
    }

    const receiptId = `RCP-REL-${rc.id}`;
    this.releaseCandidates = this.releaseCandidates.map((item) =>
      item.id === rcId ? { ...item, approvalReceiptId: receiptId, status: 'released' } : item,
    );
    this.agentRevisions = this.agentRevisions.map((rev) =>
      rev.id === rc.candidateRef.revisionId ? { ...rev, releaseStatus: 'released' } : rev,
    );
    this.agents = this.agents.map((ag) =>
      ag.id === rc.candidateRef.entityId
        ? { ...ag, activeRevisionId: rc.candidateRef.revisionId }
        : ag,
    );
    this.statusNotice = `Approved and simulated release for ${rc.title} (receipt ${receiptId}).`;
  }

  executeRollbackToRevision(targetRevisionId: string) {
    const targetRev = this.agentRevisions.find((r) => r.id === targetRevisionId);
    if (!targetRev) return;
    const check = evaluateRollbackEligibility({
      targetRevision: targetRev,
      capabilityRevisions: this.capabilityRevisions,
      quarantines: this.quarantines,
      activeRuns: this.runs,
      pendingApprovals: this.approvalRequests,
      requiredPermissionPolicyRevisionId: 'v2.0',
      requiredOutputSchemaRevisionId: 'v1.2',
    });

    if (!check.eligible) {
      this.statusNotice = `Rollback to ${targetRev.version} BLOCKED: ${check.reasons.join(' ')}`;
      return;
    }

    this.agentRevisions = this.agentRevisions.map((r) =>
      r.id === targetRev.id ? { ...r, releaseStatus: 'released' } : r,
    );
    this.agents = this.agents.map((a) =>
      a.id === targetRev.agentId ? { ...a, activeRevisionId: targetRev.id } : a,
    );
    this.selectedAgentRevisionId = targetRev.id;
    this.statusNotice = `Rolled back ${targetRev.agentId} to verified revision ${targetRev.version}; revision history and in-flight runs preserved.`;
  }

  // ==========================================================================
  // Section 39 End-to-End Vertical Slice Interactive Controller
  // ==========================================================================

  private stopScene(category: AgentRun['failureCategory'], reason: string) {
    const run = this.sceneRun;
    if (!run) return;
    const request = this.sceneRequest;
    if (request && ['approved', 'pending'].includes(request.status))
      request.status = category === 'cancelled-by-human' ? 'withdrawn' : 'invalidated';
    for (const grant of this.scopedGrants)
      if (grant.operationSnapshotId === this.sceneSnapshot?.id && !grant.consumedUses)
        grant.revokedAt = this.now();
    for (const hold of this.budgetReservations)
      if (hold.operationSnapshotId === this.sceneSnapshot?.id && hold.status === 'reserved')
        hold.status = 'released';
    run.status = category === 'cancelled-by-human' ? 'cancelled' : 'blocked';
    run.failureCategory = category;
    run.completedAt = this.now();
    this.log(run, run.status === 'cancelled' ? 'run-cancelled' : 'run-blocked', reason);
    this.verticalSlice.phase = 'halted-by-guard';
  }

  private eligibleAgent(id: string) {
    const agent = this.agents.find((a) => a.id === id);
    const rev = this.agentRevisions.find(
      (r) => r.agentId === id && r.id === agent?.activeRevisionId,
    );
    if (
      agent &&
      rev &&
      evaluateAgentEligibility(
        agent,
        rev,
        this.workspaceId,
        this.capabilityRevisions,
        this.quarantines,
      ).eligible
    )
      return rev;
    return undefined;
  }

  private certified(agent: AgentRevision, skill: string) {
    const ref = agent.skillRefs.find((r) => r.entityId === skill);
    const cap = this.capabilityRevisions.find(
      (c) => c.id === ref?.revisionId && c.capabilityId === skill,
    );
    if (
      cap &&
      evaluateCertification(
        cap,
        this.certificationReceipts,
        this.capabilityRevisions,
        agent.permissionPolicyRef.revisionId,
      ).eligibleForRelease
    )
      return ref;
    return undefined;
  }

  private permits(snap: OperationSnapshot) {
    const run = this.sceneRun;
    const scene = this.sceneChoices.find(
      (i) => i.sourceRef.entityId === run?.sourceTaskRef.entityId,
    );
    const agent = this.eligibleAgent(snap.requestingAgentRef.entityId);
    const contract = this.operationContracts.find(
      (c) => c.id === snap.operationContractRef.entityId,
    );
    const policy = this.permissionPolicies.find(
      (p) => p.id === agent?.permissionPolicyRef.entityId,
    );
    const route = this.modelRoutes.find((r) => r.id === snap.providerRouteId);
    if (
      !run ||
      !scene ||
      !agent ||
      agent.id !== snap.requestingAgentRef.revisionId ||
      !contract ||
      !policy ||
      !route ||
      route.availability !== 'available'
    )
      return false;
    if (this.verticalSlice.preset === 'generation-denied') return false;
    return permitsSceneOperation({
      run,
      snapshot: snap,
      contract,
      policy,
      scene: scene.sourceRef,
      artifact: this.sceneArtifact,
      providerId: route.providerRef.entityId,
      workspaceIds: agent.allowedWorkspaceIds,
      now: this.now(),
    });
  }

  private requestOperation(run: AgentRun, cost: number, artifact?: StagedArtifactRecord) {
    const contract = this.operationContracts.find(
      (c) => c.id === (artifact ? 'op-request-asset-registration' : 'op-stage-generated-media'),
    );
    const account = this.activeBudgetAccount;
    if (!contract || !account)
      return this.stopScene(
        'missing-dependency',
        'Missing operation contract or workspace budget.',
      );
    const snap = sceneOperation(run, contract, this.permissionPolicies[0], cost, artifact);
    if (!this.permits(snap))
      return this.stopScene(
        'permission-denied',
        'The active authority, revision or workspace policy denies this operation.',
      );
    const budget = validateBudgetReservation({
      requestedMicrosUsd: cost,
      costCertainty: 'bounded-fixture',
      account,
      existingReservations: this.budgetReservations,
    });
    if (!budget.allowed) return this.stopScene('budget-exhausted', budget.reasons.join(' '));
    if (this.verticalSlice.preset === 'budget-exhausted' && cost > 10000)
      return this.stopScene('budget-exhausted', 'The simulated run limit is $0.010.');
    this.operationSnapshots.unshift(snap);
    this.budgetReservations.unshift({
      id: 'hold-' + snap.id,
      operationSnapshotId: snap.id,
      budgetAccountId: account.id,
      reservedMicrosUsd: cost,
      settledMicrosUsd: null,
      status: 'reserved',
    });
    run.reservationIds = [...run.reservationIds, 'hold-' + snap.id];
    run.status = 'awaiting-authorization';
    this.selectedApprovalId = 'approve-' + snap.id;
    this.approvalRequests.unshift({
      id: this.selectedApprovalId,
      operationSnapshotId: snap.id,
      approvalPhase: contract.approvalPhase,
      proposedChangesSummary:
        contract.name + ' · ' + snap.targetResourceRef.entityId + ' · ' + formatMicrosUsd(cost),
      potentialSideEffects: [contract.targetOwner],
      reversibility: 'partially-reversible',
      status: 'pending',
      requestedAt: this.now(),
      expiresAt: '2026-12-05T11:00:00Z',
    });
    this.log(
      run,
      'authorization-requested',
      contract.name + ' requires separate approval. Reserved ' + formatMicrosUsd(cost) + '.',
      [snap.operationFingerprint],
    );
    this.verticalSlice.phase = artifact
      ? '5-awaiting-registration-approval'
      : '3-awaiting-generation-approval';
  }

  startScenario() {
    if (!this.sceneAvailable || this.sceneRun) return;
    const scene = this.sceneChoices.find((i) => i.sourceRef.entityId === this.sceneId);
    const architect = this.eligibleAgent('AGT-004'),
      reviewer = this.eligibleAgent('AGT-014');
    const brief = architect && this.certified(architect, 'image-generation-production-brief-skill');
    const review = reviewer && this.certified(reviewer, 'generated-media-review-skill');
    if (!scene || !architect || !reviewer || !brief || !review) {
      this.statusNotice =
        'Select an approved scene with eligible agents and certified brief and review skills.';
      return;
    }
    const id = 'RUN-DEMO-' + (this.runs.length + 1);
    const source = { ...scene.sourceRef };
    if (this.verticalSlice.preset === 'context-mismatch') source.revisionId = 'r6';
    const packet = this.assembledContextPacket;
    const route = routeModelRequest(
      {
        ...this.routingSimRequest,
        workspaceId: this.workspaceId,
        requiredCapabilities: ['text', 'vision', 'structured-output'],
        allowedProviderIds: this.routingSimRequest.allowedProviderIds.filter(
          (p) => p === 'prv-cloud-beta-vision',
        ),
        estimatedInputTokens: packet.estimatedInputTokens ?? 0,
        reservedOutputTokens: packet.reservedOutputTokens,
      },
      this.modelRoutes,
      this.models,
      this.providers,
      this.pricingFixtures,
    );
    this.runs.unshift({
      id,
      workspaceId: this.workspaceId,
      projectId: this.activeWorkspaceMeta.defaultProjectId,
      taskTitle: source.entityId + ' · Scene image review',
      sourceModule: 'Script',
      sourceTaskRef: source,
      agentRevisionRefs: [architect, reviewer].map((a) => ({
        entityId: a.agentId,
        revisionId: a.id,
      })),
      selectedCapabilityRefs: [brief, review],
      selectedRouteId: route.kind === 'selected' ? route.routeId : null,
      contextSnapshotRef: { entityId: 'packet-' + id, revisionId: 'r1' },
      councilSessionId: null,
      executionGrantIds: [],
      reservationIds: [],
      budgetPolicyRef: architect.budgetPolicyRef,
      status: 'validating',
      failureCategory: 'none',
      outputValidity: 'not-evaluated',
      traceId: 'trace-' + id,
      artifactRefs: [],
      retryCount: 0,
      recoveryOptions: [],
      simulationMode: 'simulated-execution',
      startedAt: this.now(),
      completedAt: null,
    });
    this.sceneRunId = id;
    this.selectedRunId = id;
    this.runStatusFilter = 'all';
    this.searchQuery = '';
    const run = this.runs[0];
    this.log(
      run,
      'run-queued',
      'Selected ' + source.entityId + '@' + source.revisionId + ' for a simulated image brief.',
    );
    if (
      !packet.items.some(
        (i) => i.id === scene.id && i.sourceRef.revisionId === source.revisionId,
      ) ||
      packet.estimatedInputTokens === null
    )
      return this.stopScene(
        'context-mismatch',
        'The authorized context lacks the pinned scene or its token estimate.',
      );
    this.log(
      run,
      'context-assembled',
      'Authorized context · ' + packet.estimatedInputTokens + ' estimated input tokens.',
      packet.items.map((i) => i.sourceRef.entityId + '@' + i.sourceRef.revisionId),
    );
    if (route.kind !== 'selected' || route.estimatedCostMicrosUsd === null)
      return this.stopScene('missing-dependency', route.reasons.join(' '));
    this.log(run, 'route-selected', route.reasons.join(' '));
    this.requestOperation(run, Math.max(25000, route.estimatedCostMicrosUsd));
  }

  dispatchScenario() {
    const run = this.sceneRun,
      snap = this.sceneSnapshot,
      req = this.sceneRequest,
      account = this.activeBudgetAccount;
    if (
      !run ||
      run.status !== 'awaiting-authorization' ||
      !snap ||
      !req ||
      req.status !== 'approved' ||
      !account
    )
      return;
    const grant = this.scopedGrants.find((g) => g.operationSnapshotId === snap.id);
    const receipt = this.approvalReceipts.find((r) => r.id === grant?.approvalReceiptId);
    const hold = this.budgetReservations.find(
      (h) =>
        h.operationSnapshotId === snap.id &&
        h.budgetAccountId === account.id &&
        h.status === 'reserved',
    );
    if (
      !grant ||
      !hold ||
      !validateApprovalBinding(req, receipt ?? null, snap, this.now()).valid ||
      !this.permits(snap)
    )
      return this.stopScene(
        'stale-approval',
        'Approval, reservation or policy is no longer valid.',
      );
    const registration = snap.targetOwner === 'Library';
    const dispatch = this.dispatchContext(snap, hold.reservedMicrosUsd);
    if (this.verticalSlice.preset === 'stale-approval') dispatch.currentResourceRevisionId = 'r8';
    const check = validateExecutionGrant(grant, snap, dispatch);
    if (!check.valid) return this.stopScene('stale-approval', check.reasons.join(' '));
    if (registration) {
      const result = this.submitRegistration(snap, grant);
      if (result.outcome !== 'accepted' || !result.canonicalResultRef || !this.sceneArtifact)
        return this.stopScene('permission-denied', result.reason);
      this.sceneArtifact.canonicalLibraryAssetRef = result.canonicalResultRef;
      this.sceneArtifact.lifecycleStatus = 'registered-by-owner';
      run.status = 'completed';
      run.completedAt = this.now();
      this.log(
        run,
        'run-completed',
        'Library returned ' + result.canonicalResultRef.entityId + '.',
        [result.id],
      );
    }
    grant.consumedUses++;
    const uncertain =
      !registration &&
      ['unknown-external-outcome', 'cancellation-unconfirmed'].includes(this.verticalSlice.preset);
    const settlement = reconcileReservation(
      account,
      hold,
      uncertain
        ? { kind: 'cancel-requested-unconfirmed' }
        : { kind: 'settle', settledMicrosUsd: hold.reservedMicrosUsd },
    );
    Object.assign(account, settlement.updatedAccount);
    Object.assign(hold, settlement.updatedReservation);
    if (registration) {
      if (this.verticalSlice.preset === 'duplicate-registration-prevented')
        this.retryRegistration();
      return;
    }
    this.log(
      run,
      'dispatch-started',
      'Single-use generation grant consumed by the simulated media adapter.',
      [grant.id, hold.id],
    );
    const cancel = this.verticalSlice.preset === 'cancellation-unconfirmed';
    this.externalJobs.unshift({
      id: 'job-' + run.id,
      runId: run.id,
      providerRef: { entityId: 'prv-comfy-media-engine', revisionId: 'v1.1' },
      operationSnapshotId: snap.id,
      status: uncertain ? (cancel ? 'cancel-requested' : 'unknown-outcome') : 'completed',
      cancellationRequestedAt: cancel ? this.now() : null,
      providerCancelConfirmedAt: null,
      lateOutputArtifactId: null,
      hasConsequentialSideEffects: true,
      idempotentRetrySupported: false,
      reconciliationNotes: uncertain
        ? 'Reservation held until reconciliation.'
        : 'Simulated completion.',
    });
    if (uncertain) {
      run.status = cancel ? 'cancel-requested' : 'awaiting-reconciliation';
      this.log(
        run,
        cancel ? 'cancel-requested' : 'external-outcome-unknown',
        'Provider outcome unconfirmed. Reservation retained. Reconcile in Runs & Observability.',
      );
      return;
    }
    const id = 'ART-' + run.id;
    this.stagedArtifacts.unshift({
      id,
      workspaceId: run.workspaceId,
      projectId: run.projectId,
      stagingRef: 'fixture://stage/' + id,
      mediaType: 'image',
      originRunId: run.id,
      producingCapabilityRef: run.selectedCapabilityRefs[0],
      modelRouteId: run.selectedRouteId,
      sourceBriefRef: { entityId: 'brief-' + run.id, revisionId: 'r1' },
      sceneOrShotRef: run.sourceTaskRef,
      storageRef: 'fixture://metadata/' + id,
      sizeBytes: 0,
      fixtureHashRef: null,
      hashVerified: false,
      lifecycleStatus: 'under-review',
      canonicalLibraryAssetRef: null,
      rightsVerified: false,
      createdAt: this.now(),
    });
    run.artifactRefs = [id];
    run.status = 'awaiting-review';
    run.outputValidity = 'review-required';
    this.log(
      run,
      'review-requested',
      'Transport completed. Inspect the staged reference and run the media review.',
      [id],
    );
  }

  reviewScenario() {
    const run = this.sceneRun,
      art = this.sceneArtifact,
      reviewer = this.eligibleAgent('AGT-014');
    if (!run || run.status !== 'awaiting-review' || art?.lifecycleStatus !== 'under-review') return;
    if (
      !reviewer ||
      reviewer.id !== run.agentRevisionRefs[1].revisionId ||
      this.certified(reviewer, 'generated-media-review-skill')?.revisionId !==
        run.selectedCapabilityRefs[1].revisionId
    )
      return this.stopScene(
        'missing-dependency',
        'Review capability changed. Prepare a new request.',
      );
    const schema = this.schemas.find(
      (s) =>
        s.id === reviewer.outputSchemaRef.entityId &&
        s.version === reviewer.outputSchemaRef.revisionId,
    );
    const report: Record<string, string> = {
      reviewVerdict: 'pass',
      technicalChecks: '16:9 fixture',
      recommendedAction: 'Review for registration',
    };
    if (this.verticalSlice.preset !== 'invalid-output')
      report.continuityFindings = 'Scene and brief references match.';
    const missing = schema?.requiredFields.filter((k) => !report[k]) ?? ['review schema'];
    if (missing.length) {
      art.lifecycleStatus = 'quarantined';
      run.outputValidity = 'invalid';
      run.status = 'failed';
      run.failureCategory = 'invalid-output-contract';
      run.completedAt = this.now();
      this.log(
        run,
        'output-invalid',
        'Review failed. Missing ' + missing.join(', ') + '. Output quarantined.',
      );
      return;
    }
    art.lifecycleStatus = 'approved-for-registration';
    run.outputValidity = 'valid';
    this.log(run, 'output-validated', Object.values(report).join(' · '), [
      'review-' + run.id,
      reviewer.id,
      art.id,
    ]);
    this.requestOperation(run, 0, art);
    if (this.verticalSlice.preset === 'registration-rejected' && this.sceneRequest)
      this.rejectRequest(this.sceneRequest.id);
  }

  private dispatchContext(snap: OperationSnapshot, reserved: number) {
    return {
      runId: snap.runId,
      workspaceId: this.workspaceId,
      targetResourceRef: snap.targetResourceRef,
      validatedParameters: snap.validatedParameters,
      providerRouteId: snap.providerRouteId,
      externalDestinationRefs: snap.externalDestinationRefs,
      requestedCostMicrosUsd: snap.maxEstimatedCostMicrosUsd,
      currentResourceRevisionId: snap.targetResourceRef.revisionId,
      currentPolicyRevisionId: this.permissionPolicies[0].revisionId,
      permissionEffect: 'require-approval' as const,
      availableBudgetMicrosUsd: (this.activeBudgetSummary?.availableMicrosUsd ?? 0) + reserved,
      currentTimeIso: this.now(),
    };
  }

  private submitRegistration(snap: OperationSnapshot, grant: ExecutionGrant) {
    const cmd: DomainCommandRequest = {
      id: 'CMD-DEMO-' + (this.domainCommands.length + 1),
      kind: 'request-asset-registration',
      workspaceId: this.workspaceId,
      projectId: snap.projectId,
      runId: snap.runId,
      targetOwner: 'Library',
      targetResourceRef: snap.targetResourceRef,
      executionGrantId: grant.id,
      operationSnapshotId: snap.id,
      idempotencyKey: snap.idempotencyKey,
      payloadSummary: 'Register reviewed fixture ' + snap.targetResourceRef.entityId,
      requestedAt: this.now(),
    };
    const receipt = validateDomainCommand(
      cmd,
      grant,
      snap,
      this.scopedReceipts,
      this.dispatchContext(snap, 0),
    );
    this.domainCommands.unshift(cmd);
    this.domainReceipts.unshift(receipt);
    if (this.sceneRun)
      this.log(this.sceneRun, 'domain-command-processed', receipt.reason, [cmd.id, receipt.id]);
    return receipt;
  }

  retryRegistration() {
    const snap = this.sceneSnapshot;
    if (!this.sceneArtifact?.canonicalLibraryAssetRef || !snap) return;
    const grant = this.scopedGrants.find((g) => g.operationSnapshotId === snap.id);
    if (grant) this.submitRegistration(snap, grant);
  }

  setVerticalSlicePreset(preset: VerticalSliceFailurePreset) {
    if (!this.sceneAvailable) return;
    if (this.sceneRun?.status === 'awaiting-authorization') {
      this.stopScene('cancelled-by-human', 'The operator withdrew the request.');
    }
    this.sceneRunId = '';
    this.statusNotice = null;
    this.verticalSlice = {
      preset,
      phase: '1-scene-selected',
      sceneId: 'SC-03',
      sceneRevision: preset === 'context-mismatch' || preset === 'stale-approval' ? 'r6' : 'r7',
      selectedCapabilityId: 'image-generation-production-brief-skill',
      selectedAgentId: 'AGT-014',
      selectedRouteId: 'route-beta-vision-pro',
      generationApproved: false,
      stagedArtifactId: null,
      reviewVerdict: 'pending',
      registrationApproved: false,
      canonicalLibraryRef: null,
      registrationIdempotencyKey: 'idem-vslice-sc03-r7-reg',
      statusBanner: `Vertical Slice reset with scenario preset "${preset}". Click Advance Slice Step to execute.`,
      stepsLog: [
        `[Preset: ${preset}] Scene reference ${preset === 'context-mismatch' || preset === 'stale-approval' ? 'SC-03@r6' : 'SC-03@r7'} initialized.`,
      ],
    };
  }

  advanceVerticalSlice() {
    const s = this.verticalSlice;

    if (s.phase === '1-scene-selected') {
      if (s.preset === 'context-mismatch') {
        this.verticalSlice = {
          ...s,
          phase: 'halted-by-guard',
          statusBanner:
            'BLOCKED at Context Firewall: Pinned scene revision SC-03@r6 does not match canonical head SC-03@r7.',
          stepsLog: [
            ...s.stepsLog,
            '[Context Firewall] Blocked: Stale scene revision SC-03@r6 != canonical r7.',
          ],
        };
        return;
      }
      if (s.preset === 'generation-denied') {
        this.verticalSlice = {
          ...s,
          phase: 'halted-by-guard',
          statusBanner:
            'DENIED at Permission Gateway: Scene SC-99-RESTRICTED carries an explicit policy deny rule.',
          stepsLog: [
            ...s.stepsLog,
            '[Permission Gateway] Explicit deny rule blocked op-stage-generated-media before approval creation.',
          ],
        };
        return;
      }
      if (s.preset === 'budget-exhausted') {
        this.verticalSlice = {
          ...s,
          phase: 'halted-by-guard',
          statusBanner:
            'BLOCKED at Budget Governor: Requested $0.085 render exceeds $0.030 available run allocation.',
          stepsLog: [
            ...s.stepsLog,
            '[Budget Governor] Hard stop: 85,000 microdollars > 30,000 microdollars available.',
          ],
        };
        return;
      }

      this.verticalSlice = {
        ...s,
        phase: '3-awaiting-generation-approval',
        statusBanner:
          'Phase 2 Complete: Context Firewall passed (5,640 est. tok), Beta Vision Pro selected, $0.025 reserved. Awaiting Human Generation Authorization.',
        stepsLog: [
          ...s.stepsLog,
          '[Context & Routing] Assembled pinned packet for SC-03@r7; selected route-beta-vision-pro; prepared Phase 2 generation request.',
        ],
      };
      return;
    }

    if (s.phase === '3-awaiting-generation-approval') {
      if (s.preset === 'stale-approval') {
        this.verticalSlice = {
          ...s,
          phase: 'halted-by-guard',
          statusBanner:
            'INVALIDATED before Dispatch: Canonical scene advanced to r7 after approval was bound to r6.',
          stepsLog: [
            ...s.stepsLog,
            '[ExecutionGrant Guard] Rejected stale approval fingerprint (SC-03@r6 != current r7).',
          ],
        };
        return;
      }
      if (s.preset === 'cancellation-unconfirmed') {
        this.verticalSlice = {
          ...s,
          generationApproved: true,
          phase: 'halted-by-guard',
          statusBanner:
            'CANCEL REQUESTED (Unconfirmed): Mock provider has not confirmed stop yet; reservation retained in awaiting-reconciliation.',
          stepsLog: [
            ...s.stepsLog,
            '[Run State Machine] Transitioned to cancel-requested; definitive Cancelled blocked until provider confirms.',
          ],
        };
        return;
      }
      if (s.preset === 'unknown-external-outcome') {
        this.verticalSlice = {
          ...s,
          generationApproved: true,
          phase: 'halted-by-guard',
          statusBanner:
            'AWAITING RECONCILIATION: Delegated media job returned unknown-outcome; automatic retry blocked and $0.025 reservation held.',
          stepsLog: [
            ...s.stepsLog,
            '[External Job Monitor] Outcome unknown; duplicate retry blocked to prevent double side effects.',
          ],
        };
        return;
      }
      if (s.preset === 'invalid-output') {
        this.verticalSlice = {
          ...s,
          generationApproved: true,
          stagedArtifactId: 'ART-STG-MALFORMED',
          reviewVerdict: 'invalid-schema',
          phase: 'halted-by-guard',
          statusBanner:
            'FAILED at Output Contract Validator: Transport succeeded, but review payload omitted continuityFindings.',
          stepsLog: [
            ...s.stepsLog,
            '[Output Validator] Transport completed, outputValidity=invalid; canonical registration blocked.',
          ],
        };
        return;
      }

      this.verticalSlice = {
        ...s,
        generationApproved: true,
        stagedArtifactId: 'ART-STG-901',
        reviewVerdict: 'passed',
        phase: '5-awaiting-registration-approval',
        statusBanner:
          'Staged & Reviewed: ART-STG-901 produced in staging and validated by AGT-014 v1.2. Separate Phase 3 Human Registration Approval now required.',
        stepsLog: [
          ...s.stepsLog,
          '[Generation & Review] Consumed single-use generation grant -> staged ART-STG-901 -> AGT-014 v1.2 review passed -> created separate Phase 3 registration request.',
        ],
      };
      return;
    }

    if (s.phase === '5-awaiting-registration-approval') {
      if (s.preset === 'registration-rejected') {
        this.verticalSlice = {
          ...s,
          reviewVerdict: 'rejected',
          phase: 'halted-by-guard',
          statusBanner:
            'REGISTRATION REJECTED: Human reviewer declined Library registration; ART-STG-901 remains isolated in staging.',
          stepsLog: [
            ...s.stepsLog,
            '[Phase 3 Gate] Human rejected Library registration; canonical Media Library unchanged.',
          ],
        };
        return;
      }

      // Execute validated Domain Command to Media Library owner
      const snapBase = {
        id: 'SNAP-VSLICE-REG',
        runId: 'RUN-2042',
        workspaceId: 'VAS',
        projectId: 'proj-sc03-departure',
        requestingAgentRef: { entityId: 'AGT-014', revisionId: 'agt-014-rev-v12' },
        operationContractRef: { entityId: 'op-request-asset-registration', revisionId: 'v1.0' },
        targetOwner: 'Library',
        targetResourceRef: { entityId: 'ART-STG-901', revisionId: 'r1' },
        validatedParameters: {
          artifactId: 'ART-STG-901',
          sceneId: 'SC-03',
          reviewReportId: 'REV-RPT-901',
        },
        providerRouteId: 'route-beta-vision-pro',
        externalDestinationRefs: [],
        maxEstimatedCostMicrosUsd: 17_000,
        policyRef: { entityId: 'perm-pol-standard', revisionId: 'v2.0' },
        idempotencyKey: s.registrationIdempotencyKey,
      };
      const snap: OperationSnapshot = {
        ...snapBase,
        operationFingerprint: computeOperationFingerprint(snapBase),
      };
      const grant: ExecutionGrant = {
        id: 'GRT-VSLICE-REG',
        operationSnapshotId: snap.id,
        operationFingerprint: snap.operationFingerprint,
        approvalReceiptId: 'RCP-VSLICE-REG',
        authorizingPolicyRef: snap.policyRef,
        runId: 'RUN-2042',
        workspaceId: 'VAS',
        maxCostMicrosUsd: 20_000,
        maxUses: 1,
        consumedUses: 0,
        expiresAt: '2027-01-04T12:00:00Z',
        revokedAt: null,
      };
      const cmd: DomainCommandRequest = {
        id: `CMD-VSLICE-${this.domainCommands.length + 1}`,
        kind: 'request-asset-registration',
        workspaceId: 'VAS',
        projectId: 'proj-sc03-departure',
        runId: 'RUN-2042',
        targetOwner: 'Library',
        targetResourceRef: { entityId: 'ART-STG-901', revisionId: 'r1' },
        executionGrantId: grant.id,
        operationSnapshotId: snap.id,
        idempotencyKey: s.registrationIdempotencyKey,
        payloadSummary: 'Register reviewed staged asset ART-STG-901 in canonical Media Library',
        requestedAt: '2026-12-04T10:45:00Z',
      };

      const receipt = validateDomainCommand(cmd, grant, snap, this.domainReceipts, {
        runId: 'RUN-2042',
        workspaceId: 'VAS',
        targetResourceRef: snap.targetResourceRef,
        validatedParameters: snap.validatedParameters,
        providerRouteId: snap.providerRouteId,
        externalDestinationRefs: [],
        requestedCostMicrosUsd: 17_000,
        currentResourceRevisionId: 'r1',
        currentPolicyRevisionId: 'v2.0',
        permissionEffect: 'require-approval',
        availableBudgetMicrosUsd: this.activeBudgetSummary?.availableMicrosUsd ?? 100_000,
        currentTimeIso: '2026-12-04T10:45:00Z',
      });

      this.domainCommands = [cmd, ...this.domainCommands];
      this.domainReceipts = [receipt, ...this.domainReceipts];

      if (receipt.outcome === 'accepted' && receipt.canonicalResultRef) {
        this.stagedArtifacts = this.stagedArtifacts.map((art) =>
          art.id === 'ART-STG-901'
            ? {
                ...art,
                lifecycleStatus: 'registered-by-owner',
                canonicalLibraryAssetRef: receipt.canonicalResultRef,
              }
            : art,
        );
        this.runs = this.runs.map((r) =>
          r.id === 'RUN-2042'
            ? {
                ...r,
                status: 'completed',
                outputValidity: 'valid',
                completedAt: '2026-12-04T10:45:02Z',
              }
            : r,
        );

        this.verticalSlice = {
          ...s,
          registrationApproved: true,
          canonicalLibraryRef: `${receipt.canonicalResultRef.entityId}@${receipt.canonicalResultRef.revisionId}`,
          phase: '6-registered-in-library',
          statusBanner: `Completed End-to-End Slice: Simulated Media Library accepted command (${receipt.id}) -> Canonical ref ${receipt.canonicalResultRef.entityId}@${receipt.canonicalResultRef.revisionId} recorded in AI Flight Recorder.`,
          stepsLog: [
            ...s.stepsLog,
            `[Media Library Gateway] Accepted idempotencyKey="${s.registrationIdempotencyKey}" -> ${receipt.canonicalResultRef.entityId}@${receipt.canonicalResultRef.revisionId}.`,
          ],
        };

        if (s.preset === 'duplicate-registration-prevented') {
          this.attemptDuplicateSliceRegistration();
        }
      } else {
        this.verticalSlice = {
          ...s,
          phase: 'halted-by-guard',
          statusBanner: `Domain Command ${receipt.outcome.toUpperCase()}: ${receipt.reason}`,
          stepsLog: [...s.stepsLog, `[Media Library Gateway] ${receipt.reason}`],
        };
      }
    }
  }

  attemptDuplicateSliceRegistration() {
    const s = this.verticalSlice;
    const snap = this.operationSnapshots[1];
    const grant = this.executionGrants[1];
    const dupCmd: DomainCommandRequest = {
      id: `CMD-DUP-${this.domainCommands.length + 1}`,
      kind: 'request-asset-registration',
      workspaceId: 'VAS',
      projectId: 'proj-sc03-departure',
      runId: 'RUN-2042',
      targetOwner: 'Library',
      targetResourceRef: { entityId: 'ART-STG-901', revisionId: 'r1' },
      executionGrantId: grant.id,
      operationSnapshotId: snap.id,
      idempotencyKey: s.registrationIdempotencyKey,
      payloadSummary: 'Duplicate registration attempt with identical idempotencyKey',
      requestedAt: '2026-12-04T10:46:00Z',
    };
    const dupReceipt = validateDomainCommand(dupCmd, grant, snap, this.domainReceipts, {
      runId: 'RUN-2042',
      workspaceId: 'VAS',
      targetResourceRef: snap.targetResourceRef,
      validatedParameters: snap.validatedParameters,
      providerRouteId: snap.providerRouteId,
      externalDestinationRefs: [],
      requestedCostMicrosUsd: 17_000,
      currentResourceRevisionId: 'r1',
      currentPolicyRevisionId: 'v2.0',
      permissionEffect: 'require-approval',
      availableBudgetMicrosUsd: this.activeBudgetSummary?.availableMicrosUsd ?? 100_000,
      currentTimeIso: '2026-12-04T10:46:00Z',
    });

    this.verticalSlice = {
      ...s,
      statusBanner: `DUPLICATE PREVENTED (${dupReceipt.outcome.toUpperCase()}): ${dupReceipt.reason}`,
      stepsLog: [...s.stepsLog, `[Idempotency Guard] ${dupReceipt.reason}`],
    };
  }

  // ==========================================================================
  // Skills & Tools V22 Actions, Draft Branching, Undo/Redo & Section 28 Slice
  // ==========================================================================

  selectCapability(capabilityId: string, revisionId?: string) {
    this.selectedCapabilityId = capabilityId;
    this.invocationSimCapabilityId = capabilityId;
    const def = this.capabilityIdentities.find((d) => d.id === capabilityId);
    const targetRev =
      (revisionId
        ? this.capabilityRevisions.find(
            (r) => r.capabilityId === capabilityId && r.id === revisionId,
          )
        : undefined) ??
      this.capabilityRevisions.find(
        (r) =>
          r.capabilityId === capabilityId &&
          r.id === (def?.defaultReleasedRevisionRef ?? def?.activeRevisionId),
      ) ??
      this.capabilityRevisions.find((r) => r.capabilityId === capabilityId);

    if (targetRev) {
      this.selectedCapabilityRevisionId = targetRev.id;
      const toolOp = this.toolOperations.find((op) => op.toolRevisionRef === targetRev.id);
      if (toolOp) {
        this.selectedToolOperationId = toolOp.id;
      }
      const matchingFixture = this.sandboxFixtures.find((f) => f.capabilityId === capabilityId);
      if (matchingFixture) {
        this.selectedSandboxFixtureId = matchingFixture.id;
        this.sandboxInputJson = matchingFixture.inputJson;
        this.sandboxOutputJson = matchingFixture.expectedOutputJson;
      }
      const revs = this.capabilityRevisions.filter((r) => r.capabilityId === capabilityId);
      this.capDiffBaselineRevisionId = revs[0]?.id ?? targetRev.id;
      this.capDiffCandidateRevisionId = revs[1]?.id ?? revs[0]?.id ?? targetRev.id;
    }
  }

  loadSandboxFixture(fixtureId: string) {
    const fx = this.sandboxFixtures.find((f) => f.id === fixtureId);
    if (!fx) return;
    this.selectedSandboxFixtureId = fx.id;
    this.sandboxInputJson = fx.inputJson;
    this.sandboxOutputJson = fx.expectedOutputJson;
  }

  selectResolutionPreset(presetId: string) {
    const preset = this.resolutionPresets.find((p) => p.id === presetId);
    if (!preset) return;
    this.selectedResolutionPresetId = preset.id;
    this.activeResolutionRequest = { ...preset, workspaceId: this.workspaceId };
  }

  branchCapabilityDraft(): string {
    const def = this.selectedCapabilityDefinition;
    const base = this.selectedCapabilityRevision;
    const existingDrafts = this.capabilityRevisions.filter(
      (r) => r.capabilityId === def.id && resolveCapabilityRevisionState(r) === 'draft',
    );
    const nextIdx = existingDrafts.length + 1;
    const baseCleanVersion = base.version.replace(/-demo|-spec|-snapshot/g, '');
    const draftVersion = `${baseCleanVersion}-draft.${nextIdx}`;
    const draftRevId = `caprev-${def.id}-local-draft-${nextIdx}`;

    const baseMission = this.capabilityMissions.find((m) => m.id === base.missionRef);
    const draftMissionId = `cmis-${draftRevId}`;
    if (baseMission) {
      this.capabilityMissions = [
        ...this.capabilityMissions,
        {
          ...baseMission,
          id: draftMissionId,
          version: draftVersion,
        },
      ];
    }

    const baseInst = this.capabilityInstructionDocs.find((i) => i.id === base.instructionRef);
    const draftInstId = `cinst-${draftRevId}`;
    this.capabilityInstructionDocs = [
      ...this.capabilityInstructionDocs,
      {
        id: draftInstId,
        version: draftVersion,
        title: `${def.id} / SKILL.md (${draftVersion})`,
        markdownBody:
          baseInst?.markdownBody ??
          `# ${def.displayName ?? def.name} (${draftVersion})\n\nLocal uncommitted draft branched from ${base.version}.`,
        referencedResourcePaths: baseInst?.referencedResourcePaths ?? [],
        referencedSchemaIds: baseInst?.referencedSchemaIds ?? [],
        referencedEntryPointIds: baseInst?.referencedEntryPointIds ?? [],
        referencedFailureCodes: baseInst?.referencedFailureCodes ?? [],
        updatedAt: '2026-12-12T12:30:00Z',
      },
    ];

    const draftRev: CapabilityRevision = {
      ...base,
      id: draftRevId,
      parentRevisionRef: base.id,
      version: draftVersion,
      lifecycle: 'draft',
      revisionState: 'draft',
      missionRef: baseMission ? draftMissionId : base.missionRef,
      instructionRef: draftInstId,
      certificationReceiptRefs: [], // Never auto-inherit certification on a new draft! (Section 15.4)
      changeSummary: `Branched local draft ${draftVersion} from ${base.version} (released revision and pinned consumers preserved untouched).`,
      createdBy: 'human:capability-engineer',
      createdAt: '2026-12-12T12:30:00Z',
    };

    this.capabilityRevisions = [...this.capabilityRevisions, draftRev];
    this.capabilityIdentities = this.capabilityIdentities.map((item) =>
      item.id === def.id ? { ...item, currentDraftRevisionRef: draftRevId } : item,
    );

    if (base.effectProfileRef) {
      const baseEff = this.capabilityEffectProfiles.find((e) => e.id === base.effectProfileRef);
      if (baseEff) {
        this.capabilityEffectProfiles = [
          ...this.capabilityEffectProfiles,
          { ...baseEff, id: `eff-${draftRevId}`, capabilityRevisionRef: draftRevId },
        ];
      }
    }

    this.selectedCapabilityRevisionId = draftRevId;
    this.capDiffBaselineRevisionId = base.id;
    this.capDiffCandidateRevisionId = draftRevId;
    this.statusNotice = `Branched editable draft ${def.id}@${draftVersion}. Released revision ${base.version} and pinned consumers remain immutable.`;
    return draftRevId;
  }

  updateSelectedCapabilityDraft(patch: {
    description?: string;
    missionPurpose?: string;
    instructionMarkdown?: string;
  }) {
    const rev = this.selectedCapabilityRevision;
    if (resolveCapabilityRevisionState(rev) !== 'draft') {
      this.statusNotice = `Immutable Guard: Revision ${rev.version} is "${resolveCapabilityRevisionState(rev)}". Branch a local draft first.`;
      return;
    }

    const currMission = this.capabilityMissions.find((m) => m.id === rev.missionRef);
    const currInst = this.capabilityInstructionDocs.find((i) => i.id === rev.instructionRef);

    this.capabilityDraftUndoStack = [
      ...this.capabilityDraftUndoStack,
      {
        revisionId: rev.id,
        description: rev.description,
        missionPurpose: currMission?.purpose ?? rev.description,
        instructionMarkdown: currInst?.markdownBody ?? '',
      },
    ];
    this.capabilityDraftRedoStack = [];

    if (patch.description !== undefined) {
      this.capabilityRevisions = this.capabilityRevisions.map((item) =>
        item.id === rev.id ? { ...item, description: patch.description! } : item,
      );
    }
    if (patch.missionPurpose !== undefined && currMission) {
      this.capabilityMissions = this.capabilityMissions.map((m) =>
        m.id === currMission.id ? { ...m, purpose: patch.missionPurpose! } : m,
      );
    }
    if (patch.instructionMarkdown !== undefined && currInst) {
      this.capabilityInstructionDocs = this.capabilityInstructionDocs.map((doc) =>
        doc.id === currInst.id ? { ...doc, markdownBody: patch.instructionMarkdown! } : doc,
      );
    }
  }

  undoCapabilityDraftEdit() {
    const last = this.capabilityDraftUndoStack.at(-1);
    if (!last) return;
    const rev = this.capabilityRevisions.find((r) => r.id === last.revisionId);
    if (!rev || resolveCapabilityRevisionState(rev) !== 'draft') return;
    const currMission = this.capabilityMissions.find((m) => m.id === rev.missionRef);
    const currInst = this.capabilityInstructionDocs.find((i) => i.id === rev.instructionRef);

    this.capabilityDraftRedoStack = [
      ...this.capabilityDraftRedoStack,
      {
        revisionId: rev.id,
        description: rev.description,
        missionPurpose: currMission?.purpose ?? rev.description,
        instructionMarkdown: currInst?.markdownBody ?? '',
      },
    ];
    this.capabilityDraftUndoStack = this.capabilityDraftUndoStack.slice(0, -1);

    this.capabilityRevisions = this.capabilityRevisions.map((item) =>
      item.id === rev.id ? { ...item, description: last.description } : item,
    );
    if (currMission) {
      this.capabilityMissions = this.capabilityMissions.map((m) =>
        m.id === currMission.id ? { ...m, purpose: last.missionPurpose } : m,
      );
    }
    if (currInst) {
      this.capabilityInstructionDocs = this.capabilityInstructionDocs.map((doc) =>
        doc.id === currInst.id ? { ...doc, markdownBody: last.instructionMarkdown } : doc,
      );
    }
  }

  redoCapabilityDraftEdit() {
    const next = this.capabilityDraftRedoStack.at(-1);
    if (!next) return;
    const rev = this.capabilityRevisions.find((r) => r.id === next.revisionId);
    if (!rev || resolveCapabilityRevisionState(rev) !== 'draft') return;
    const currMission = this.capabilityMissions.find((m) => m.id === rev.missionRef);
    const currInst = this.capabilityInstructionDocs.find((i) => i.id === rev.instructionRef);

    this.capabilityDraftUndoStack = [
      ...this.capabilityDraftUndoStack,
      {
        revisionId: rev.id,
        description: rev.description,
        missionPurpose: currMission?.purpose ?? rev.description,
        instructionMarkdown: currInst?.markdownBody ?? '',
      },
    ];
    this.capabilityDraftRedoStack = this.capabilityDraftRedoStack.slice(0, -1);

    this.capabilityRevisions = this.capabilityRevisions.map((item) =>
      item.id === rev.id ? { ...item, description: next.description } : item,
    );
    if (currMission) {
      this.capabilityMissions = this.capabilityMissions.map((m) =>
        m.id === currMission.id ? { ...m, purpose: next.missionPurpose } : m,
      );
    }
    if (currInst) {
      this.capabilityInstructionDocs = this.capabilityInstructionDocs.map((doc) =>
        doc.id === currInst.id ? { ...doc, markdownBody: next.instructionMarkdown } : doc,
      );
    }
  }

  createOrImportCapabilityDraft() {
    if (this.skillCreationMethod === 'import-existing-skill') {
      const validation = validateImportedManifest(this.skillImportManifestJson);
      this.lastSkillManifestValidation = validation;
      if (!validation.valid || !validation.sanitizedCapabilityName) {
        this.statusNotice = `Import Rejected: ${validation.errors.join(' ')}`;
        return;
      }

      const raw = JSON.parse(this.skillImportManifestJson) as Record<string, unknown>;
      const id = validation.sanitizedCapabilityName;
      const uniqueId = this.capabilityIdentities.some((c) => c.id === id)
        ? `${id}-imported-draft`
        : id;
      const revId = `caprev-${uniqueId}-v01-draft`;
      const kind = raw.kind === 'tool' ? 'tool' : 'skill';

      const newDef: CapabilityDefinition = {
        id: uniqueId,
        name: uniqueId,
        canonicalName: id, // Preserves imported canonicalName so duplicate identity collision detector catches duplicates!
        displayName: typeof raw.displayName === 'string' ? raw.displayName : uniqueId,
        description:
          typeof raw.description === 'string'
            ? raw.description
            : 'Imported untrusted capability package held in draft review.',
        kind,
        lifecycleStage:
          typeof raw.lifecycleStage === 'string' ? raw.lifecycleStage : 'Quality Safety',
        classification: kind === 'tool' ? 'external-tool' : 'declarative-skill',
        activeRevisionId: revId,
        currentDraftRevisionRef: revId,
        defaultReleasedRevisionRef: null,
        origin: 'imported-unverified',
        ownerRef: typeof raw.ownerRef === 'string' ? raw.ownerRef : 'External Import Review Queue',
        scope: { kind: 'shared' },
        categoryRefs: ['imported-draft'],
        lifecycleStageRefs: ['Quality Safety'],
        availability: 'enabled',
        sourceRef: `imported://untrusted/${uniqueId}/vas.manifest.json`,
        createdAt: '2026-12-12T13:00:00Z',
        updatedAt: '2026-12-12T13:00:00Z',
      };

      const newRev: CapabilityRevision = {
        id: revId,
        capabilityId: uniqueId,
        parentRevisionRef: null,
        version: 'v0.1-imported-draft',
        sourceRef: `imported://untrusted/${uniqueId}/vas.manifest.json`,
        kind,
        classification: kind === 'tool' ? 'external-tool' : 'declarative-skill',
        executionKind: 'declarative',
        v22ExecutionKind: 'instruction-only',
        revisionState: 'draft', // Always forced to draft!
        description: newDef.description ?? uniqueId,
        lifecycleStage: newDef.lifecycleStage,
        entryPointRef: null,
        inputSchemaRef: { entityId: 'sch-scene-brief-in', revisionId: 'v1.0' },
        outputSchemaRef: { entityId: 'sch-production-brief-out', revisionId: 'v1.1' },
        v22InputSchemaId: 'csch-scene-brief-in',
        v22OutputSchemaId: 'csch-production-brief-out',
        failureContractRef: 'fc-general-capability-v10',
        effectProfileRef: 'eff-instruction-pure',
        dependencyRefs: [],
        permissionPolicyRef: { entityId: 'perm-pol-standard', revisionId: 'v2.0' },
        certificationReceiptRefs: [], // Zero inherited or manifest-claimed certification!
        supportedEnvironments: ['demo-frontend-sandbox'],
        requiredPermissions: ['op-read-approved-scene-brief'],
        sideEffects: ['none'],
        dataTransferRequirement: 'local-only',
        licenseReviewStatus: 'not-evaluated',
        securityReviewStatus: 'not-evaluated',
        knownLimitations: [
          'Imported as untrusted data: zero scripts executed, zero dependencies installed, privilege claims stripped.',
        ],
        dependentAgentIds: [],
        dependentWorkflowIds: [],
        progressiveLayers: {
          'discovery-metadata': { tokenEstimate: 48, summary: 'Imported draft metadata' },
          'selected-instructions': { tokenEstimate: 180, summary: 'Draft SKILL.md preview' },
          'required-resources': { tokenEstimate: 90, summary: 'Unverified package resources' },
          'authorized-invocation': { tokenEstimate: 50, summary: 'Blocked until certified' },
        },
        lifecycle: 'draft',
        changeSummary: `Imported untrusted manifest (${validation.strippedUnauthorizedFields.length} unauthorized field(s) stripped).`,
        createdBy: 'human:capability-engineer',
        createdAt: '2026-12-12T13:00:00Z',
      };

      this.capabilityIdentities = [newDef, ...this.capabilityIdentities];
      this.capabilityRevisions = [newRev, ...this.capabilityRevisions];
      this.selectCapability(uniqueId, revId);
      this.statusNotice = `Imported "${uniqueId}" strictly as unverified draft (${validation.strippedUnauthorizedFields.length} unauthorized privilege claim(s) stripped).`;
      return;
    }

    // Paths 2, 3, 4: Blueprint / AI-assisted simulated draft / Register Existing Tool
    const cleanId = this.newCapabilityCanonicalName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-');
    if (!cleanId) return;
    const isTool = this.skillCreationMethod === 'register-existing-tool';
    const uniqueId = this.capabilityIdentities.some((c) => c.id === cleanId)
      ? `${cleanId}-draft`
      : cleanId;
    const revId = `caprev-${uniqueId}-v01`;

    const newDef: CapabilityDefinition = {
      id: uniqueId,
      name: uniqueId,
      canonicalName: uniqueId,
      displayName: this.newCapabilityDisplayName.trim() || uniqueId,
      description:
        this.skillCreationMethod === 'ai-assisted-draft'
          ? `[Simulated AI-Assisted Draft] ${this.newCapabilityDescription}`
          : this.newCapabilityDescription,
      kind: isTool ? 'tool' : 'skill',
      lifecycleStage: 'Quality Safety',
      classification: isTool ? 'deterministic-function' : 'declarative-skill',
      activeRevisionId: revId,
      currentDraftRevisionRef: revId,
      defaultReleasedRevisionRef: null,
      origin: 'synthetic-control-plane',
      ownerRef: this.newCapabilityOwnerRef.trim() || 'Quality Safety Domain',
      scope: { kind: 'shared' },
      categoryRefs: ['local-draft'],
      lifecycleStageRefs: ['Quality Safety'],
      availability: 'enabled',
      sourceRef: `local-draft://${uniqueId}/${isTool ? 'tool.manifest.json' : 'SKILL.md'}`,
      createdAt: '2026-12-12T13:10:00Z',
      updatedAt: '2026-12-12T13:10:00Z',
    };

    const newRev: CapabilityRevision = {
      id: revId,
      capabilityId: uniqueId,
      parentRevisionRef: null,
      version: 'v0.1-draft',
      sourceRef: newDef.sourceRef!,
      kind: newDef.kind,
      classification: newDef.classification,
      executionKind: isTool ? 'deterministic-function' : 'declarative',
      v22ExecutionKind: isTool ? 'deterministic' : this.newCapabilityExecKind,
      revisionState: 'draft',
      description: newDef.description!,
      lifecycleStage: 'Quality Safety',
      entryPointRef: isTool ? `synthetic://vas-tools/${uniqueId}` : null,
      inputSchemaRef: { entityId: 'sch-scene-brief-in', revisionId: 'v1.0' },
      outputSchemaRef: { entityId: 'sch-production-brief-out', revisionId: 'v1.1' },
      v22InputSchemaId: 'csch-scene-brief-in',
      v22OutputSchemaId: 'csch-production-brief-out',
      failureContractRef: isTool ? 'fc-tool-operation-v10' : 'fc-general-capability-v10',
      effectProfileRef: 'eff-instruction-pure',
      dependencyRefs: [],
      permissionPolicyRef: { entityId: 'perm-pol-standard', revisionId: 'v2.0' },
      certificationReceiptRefs: [],
      supportedEnvironments: ['demo-frontend-sandbox'],
      requiredPermissions: ['op-read-approved-scene-brief'],
      sideEffects: ['none'],
      dataTransferRequirement: 'local-only',
      licenseReviewStatus: 'passed',
      securityReviewStatus: 'not-evaluated',
      knownLimitations: ['Unverified local draft created via Skill Creation Studio.'],
      dependentAgentIds: [],
      dependentWorkflowIds: [],
      progressiveLayers: {
        'discovery-metadata': { tokenEstimate: 45, summary: `${uniqueId} draft metadata` },
        'selected-instructions': { tokenEstimate: 160, summary: 'Draft operational specification' },
        'required-resources': { tokenEstimate: 85, summary: 'Draft contract bindings' },
        'authorized-invocation': { tokenEstimate: 48, summary: 'Inert draft preview' },
      },
      lifecycle: 'draft',
      changeSummary: `Created via ${this.skillCreationMethod} (unverified draft).`,
      createdBy: 'human:capability-engineer',
      createdAt: '2026-12-12T13:10:00Z',
    };

    this.capabilityIdentities = [newDef, ...this.capabilityIdentities];
    this.capabilityRevisions = [newRev, ...this.capabilityRevisions];
    this.selectCapability(uniqueId, revId);
    this.skillCreationModalOpen = false;
    this.statusNotice = `Created unverified ${newDef.kind} draft "${uniqueId}@v0.1-draft".`;
  }

  recordOverlapDecision(overlapId: string, decision: OwnershipResolutionAction) {
    this.capabilityOverlapAssessments = this.capabilityOverlapAssessments.map((item) =>
      item.id === overlapId ? { ...item, selectedDecision: decision } : item,
    );
    this.statusNotice = `Recorded human ownership decision "${decision}" on ${overlapId} (original packages preserved unmodified).`;
  }

  updateAuditFindingReviewState(
    findingId: string,
    reviewState: CapabilityAuditFinding['reviewState'],
  ) {
    this.capabilityAuditFindings = this.capabilityAuditFindings.map((f) =>
      f.id === findingId ? { ...f, reviewState } : f,
    );
  }

  stagePackHandoffProposal() {
    const proposal = buildReferenceOnlyPackProposal({
      pack: this.selectedCapabilityPack,
      targetConsumerKind: this.packHandoffDestination,
      targetConsumerId: this.packHandoffTargetId,
    });
    this.lastPackHandoffSummary = proposal.reviewSummary;
    this.statusNotice = proposal.reviewSummary;
  }

  loadSkillsV22Scenario(code: string) {
    const scen = this.skillsV22Scenarios.find((s) => s.code === code);
    if (!scen) return;
    this.skillsWorkbenchMode = scen.focusMode;
    this.capabilityKindFilter = 'all';
    this.capabilityLifecycleFilter = 'all';
    this.capabilityStageFilter = 'all';
    this.capabilityExecKindFilter = 'all';
    this.capabilityCertFilter = 'all';
    this.capabilityAvailabilityFilter = 'all';
    this.capabilityLocalSearch = '';

    this.selectCapability(scen.capabilityId);

    if (code === 'SKT-04') {
      this.selectedToolOperationId = 'top-mcp-unverified-fetch';
    } else if (code === 'SKT-06') {
      this.selectResolutionPreset('task-req-sc03-video-pinned-gmr');
    } else if (code === 'SKT-12') {
      this.aliasLookupQuery = 'media-handoff-router';
    } else if (code === 'SKT-14') {
      this.capDiffBaselineRevisionId = 'caprev-generated-media-review-v13';
      this.capDiffCandidateRevisionId = 'caprev-generated-media-review-v20-breaking';
      this.skillsBottomDockOpen = true;
      this.skillsBottomDockTab = 'genome-diff';
    } else if (code === 'SKT-15') {
      this.capDiffBaselineRevisionId = 'caprev-generated-media-review-v13';
      this.capDiffCandidateRevisionId = 'caprev-generated-media-review-v14-extnet';
      this.skillsBottomDockOpen = true;
      this.skillsBottomDockTab = 'genome-diff';
    } else if (code === 'SKT-18') {
      this.selectedToolOperationId = 'top-external-render-dispatch';
      this.simulatedToolFailureCode = 'unknown_outcome';
    } else if (code === 'SKT-19') {
      this.selectResolutionPreset('task-req-cross-workspace-vsa');
    } else if (code === 'SKT-20') {
      this.selectResolutionPreset('task-req-volumetric-nerf');
    } else if (code === 'SKT-22') {
      this.skillCreationModalOpen = true;
      this.skillCreationMethod = 'import-existing-skill';
      this.skillImportManifestJson = this.sampleUntrustedGrantManifestJson;
      this.lastSkillManifestValidation = validateImportedManifest(
        this.sampleUntrustedGrantManifestJson,
      );
    } else if (code === 'SKT-23') {
      this.skillCreationModalOpen = true;
      this.skillCreationMethod = 'import-existing-skill';
      this.skillImportManifestJson = this.sampleTraversalManifestJson;
      this.lastSkillManifestValidation = validateImportedManifest(this.sampleTraversalManifestJson);
    } else if (code === 'SKT-24') {
      this.capabilityLocalSearch = 'non-existent-quantum-hologram-capability-xyz';
    }

    this.statusNotice = `Loaded ${scen.code}: ${scen.title} -> ${scen.expectedOutcome}`;
  }

  advanceSkillsV22VerticalSlice() {
    const next = Math.min(16, this.skillsV22SliceStep + 1);
    this.skillsV22SliceStep = next;

    if (next === 2) {
      this.selectCapability('generated-media-review-skill', 'caprev-generated-media-review-v13');
      this.skillsWorkbenchMode = 'engineering';
      this.activeDnaSection = 'identity-ownership';
      this.skillsV22SliceLog = [
        ...this.skillsV22SliceLog,
        '[Step 2/16] Inspected canonical identity generated-media-review-skill@v1.3-demo (distinct from consumer agent AGT-014).',
      ];
    } else if (next === 3) {
      this.skillsWorkbenchMode = 'engineering';
      this.activeDnaSection = 'package-resources';
      this.selectedResourceId = 'res-gmr-skill-md';
      this.skillsV22SliceLog = [
        ...this.skillsV22SliceLog,
        '[Step 3/16] Inspected Package Explorer: SKILL.md, schemas/, references/, tests/, optional vas.manifest.json, and 48 inert historical script listings.',
      ];
    } else if (next === 4) {
      this.activeDnaSection = 'contracts-sandbox';
      this.skillsV22SliceLog = [
        ...this.skillsV22SliceLog,
        '[Step 4/16] Inspected GeneratedMediaReviewInput (4 required refs + still-image MIME), GeneratedMediaReviewReport, and 6-rule FailureContract.',
      ];
    } else if (next === 5) {
      this.activeDnaSection = 'contracts-sandbox';
      this.loadSandboxFixture('sbx-gmr-valid-sc03');
      this.skillsV22SliceLog = [
        ...this.skillsV22SliceLog,
        '[Step 5/16] Validated local SC-03 still-image fixture against csch-gmr-input-v13 -> VALID (local contract check only).',
      ];
    } else if (next === 6 || next === 7) {
      this.activeDnaSection = 'contracts-sandbox';
      this.loadSandboxFixture('sbx-gmr-missing-ingest');
      this.skillsV22SliceStep = 7;
      this.skillsV22SliceLog = [
        ...this.skillsV22SliceLog,
        '[Steps 6–7/16] Omitted normalizedMediaResultRef -> Contract Sandbox deterministically emitted structured failure outcome "blocked_by_missing_ingest" escalating to external-media-result-ingest-skill.',
      ];
    } else if (next === 8) {
      this.skillsWorkbenchMode = 'certification';
      this.capabilityReadinessPurpose = 'release';
      this.skillsV22SliceLog = [
        ...this.skillsV22SliceLog,
        '[Step 8/16] Inspected 10 Qualification Checkpoints & Scoped Certification v22cert-gmr-v13-image (supportedInputTypes: image/png, image/webp).',
      ];
    } else if (next === 9) {
      const draftId = this.skillsV22SliceDraftId ?? this.branchCapabilityDraft();
      this.skillsV22SliceDraftId = draftId;
      this.skillsWorkbenchMode = 'engineering';
      this.skillsV22SliceLog = [
        ...this.skillsV22SliceLog,
        `[Step 9/16] Created uncommitted local draft revision (${draftId}) without mutating released v1.3-demo or inheriting certification.`,
      ];
    } else if (next === 10) {
      this.skillsWorkbenchMode = 'maintenance';
      this.capDiffBaselineRevisionId = 'caprev-generated-media-review-v13';
      this.capDiffCandidateRevisionId =
        this.skillsV22SliceDraftId ?? 'caprev-generated-media-review-v14-extnet';
      this.skillsBottomDockTab = 'genome-diff';
      this.skillsV22SliceLog = [
        ...this.skillsV22SliceLog,
        '[Step 10/16] Compared draft against released v1.3-demo across all 14 Capability Genome Diff dimensions.',
      ];
    } else if (next === 11 || next === 12) {
      this.skillsWorkbenchMode = 'dependency';
      this.skillsV22SliceStep = 12;
      this.skillsV22SliceLog = [
        ...this.skillsV22SliceLog,
        '[Steps 11–12/16] Inspected Consumer Blast Radius: AGT-014@v1.2, AGT-022@v1.5, and wf-sc03-visual-pack@r4 remain safely pinned to caprev-generated-media-review-v13 (1 foreign vas-workspace consumer redacted).',
      ];
    } else if (next === 13) {
      this.skillsWorkbenchMode = 'resolution';
      this.selectResolutionPreset('task-req-sc03-image-review');
      this.skillsV22SliceLog = [
        ...this.skillsV22SliceLog,
        '[Step 13/16] Resolved SC-03 image/png review request -> Eligible selection proposal: generated-media-review-skill@v1.3-demo (authorizationRequired: true).',
      ];
    } else if (next === 14 || next === 15) {
      this.skillsWorkbenchMode = 'resolution';
      this.selectResolutionPreset('task-req-sc03-video-pinned-gmr');
      this.skillsV22SliceStep = 15;
      this.skillsV22SliceLog = [
        ...this.skillsV22SliceLog,
        '[Steps 14–15/16] Rejected video/mp4 request against image-only certification scope on generated-media-review-skill -> Emitted explicit CapabilityGapReport (zero unqualified fallback).',
      ];
    } else if (next === 16) {
      this.skillsWorkbenchMode = 'resolution';
      this.selectResolutionPreset('task-req-sc04-video-unpinned');
      this.skillsV22SliceLog = [
        ...this.skillsV22SliceLog,
        '[Step 16/16] Unpinned video/mp4 resolution selected qualified video-certified alternative generated-video-temporal-review-skill@v1.0-demo!',
      ];
    }
  }

  resetSkillsV22VerticalSlice() {
    this.skillsV22SliceStep = 1;
    this.selectCapability('generated-media-review-skill', 'caprev-generated-media-review-v13');
    this.skillsWorkbenchMode = 'engineering';
    this.activeDnaSection = 'mission-boundaries';
    this.loadSandboxFixture('sbx-gmr-valid-sc03');
    this.selectResolutionPreset('task-req-sc03-image-review');
    this.skillsV22SliceLog = [
      '[Step 1/16] Reset vertical slice to generated-media-review-skill@v1.3-demo.',
    ];
    this.statusNotice = 'Reset Section 28 Skills & Tools V22 vertical slice to Step 1.';
  }

  // ==========================================================================
  // Context & Memory V24 Derived Projections & Interactive Actions (Sections 5–31)
  // ==========================================================================

  activeV24Request = $derived.by(() => {
    if (this.isEmptyOperationalView) return null;
    return this.v24ContextRequests.find((r) => r.workspaceId === this.workspaceId) ?? null;
  });

  activeV24Catalog = $derived.by(() => {
    const base = this.v24CatalogEntries.filter((c) => {
      if (c.scope.kind === 'global' || c.scope.kind === 'shared') return true;
      return c.scope.workspaceId === this.workspaceId;
    });
    if (this.ctmSimulateMissingSource) {
      return base.filter((c) => c.entityId !== 'BRIEF-P07-SC04');
    }
    return base;
  });

  activeV24Blocks = $derived.by(() => {
    if (!this.activeV24Request) return [];
    const list = this.v24ContextBlocksByRequestId[this.activeV24Request.id] ?? [];
    if (!this.ctmOwnerFilter || this.ctmOwnerFilter === 'all') return list;
    return list.filter((b) => b.sourceRefs.some((sr) => sr.ownerModuleRef === this.ctmOwnerFilter));
  });

  allActiveRequestV24Blocks = $derived.by(() => {
    if (!this.activeV24Request) return [];
    return this.v24ContextBlocksByRequestId[this.activeV24Request.id] ?? [];
  });

  selectedV24Block = $derived(
    this.allActiveRequestV24Blocks.find((b) => b.id === this.ctmSelectedBlockId) ??
      this.allActiveRequestV24Blocks.find((b) => b.kind === 'project-constraint') ??
      this.allActiveRequestV24Blocks[0] ??
      null,
  );

  selectedV24BlockAuthorityCheck = $derived(
    this.selectedV24Block
      ? validateInstructionAuthority({
          origin: this.selectedV24Block.origin,
          claimedAuthority: this.selectedV24Block.authority,
          excerptText: this.selectedV24Block.sanitizedExcerpt,
        })
      : null,
  );

  activeV24BudgetProfile = $derived(
    this.v24BudgetProfiles.find((p) => p.id === this.ctmSelectedBudgetProfileId) ??
      this.v24BudgetProfiles[0],
  );

  scopedV24Memories = $derived.by(() => {
    return this.v24Memories.filter((m) => {
      const scopeOk = evaluateScopeEligibility({
        targetScope: m.scope,
        activeWorkspaceId: this.workspaceId,
        activeProjectId: this.activeWorkspaceMeta.defaultProjectId,
        activeSeriesId: 'SER-DOC-07',
        activeSessionId: null,
        activeRunId: this.activeV24Request?.runRef ?? null,
        scopeMode: this.scopeMode,
        sharedGrants: this.v24SharedGrants,
        nowIso: CTM_V24_EVAL_NOW_ISO,
      });
      if (!scopeOk.eligible) return false;
      if (this.activeWorkspaceMeta.isEmptyDemo && m.scope.kind === 'global') return false;
      return true;
    });
  });

  filteredV24Memories = $derived.by(() => {
    const q = this.ctmLocalSearch.trim().toLowerCase();
    return this.scopedV24Memories.filter((m) => {
      if (this.ctmMemoryScopeFilter !== 'all' && m.scope.kind !== this.ctmMemoryScopeFilter) {
        return false;
      }
      if (this.ctmMemoryKindFilter !== 'all' && m.kind !== this.ctmMemoryKindFilter) {
        return false;
      }
      if (this.ctmMemoryTierFilter !== 'all' && m.tier !== this.ctmMemoryTierFilter) {
        return false;
      }
      if (
        this.ctmOwnerFilter !== 'all' &&
        !m.sourceRefs.some((sr) => sr.ownerModuleRef === this.ctmOwnerFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        m.memoryId.toLowerCase().includes(q) ||
        m.title.toLowerCase().includes(q) ||
        (m.statementSummary ?? '').toLowerCase().includes(q) ||
        m.kind.toLowerCase().includes(q)
      );
    });
  });

  v24MemoryScopeCounts = $derived.by(() => {
    const counts = {
      run: 0,
      session: 0,
      project: 0,
      series: 0,
      workspace: 0,
      shared: 0,
      global: 0,
    };
    for (const m of this.scopedV24Memories) {
      counts[m.scope.kind] += 1;
    }
    return counts;
  });

  selectedV24Memory = $derived(
    this.scopedV24Memories.find((m) => m.id === this.ctmSelectedMemoryId) ??
      this.scopedV24Memories[0] ??
      null,
  );

  selectedV24MemoryPromotionEval = $derived(
    this.selectedV24Memory
      ? previewMemoryPromotion({
          memory: this.selectedV24Memory,
          activeWorkspaceId: this.workspaceId,
          candidateCategoryHint: this.ctmCandidateDestinationHint,
        })
      : null,
  );

  selectedV24MemoryValidity = $derived(
    this.selectedV24Memory
      ? evaluateMemoryValidity(this.selectedV24Memory, CTM_V24_EVAL_NOW_ISO)
      : null,
  );

  pendingV24MemoryCandidates = $derived(
    this.scopedV24Memories.filter(
      (m) => m.lifecycleState === 'candidate' || m.lifecycleState === 'under-review',
    ),
  );

  scopedV24Conflicts = $derived(
    this.isEmptyOperationalView
      ? []
      : this.v24MemoryConflicts.filter((c) => c.workspaceId === this.workspaceId),
  );

  activeV24DraftAssembly = $derived.by(() => {
    if (!this.activeV24Request) return null;
    const reqs = this.v24TaskRequirements.filter((r) =>
      this.activeV24Request!.requirementRefs.includes(r.id),
    );
    return assembleContextDraft({
      request: this.activeV24Request,
      blocks: this.allActiveRequestV24Blocks,
      budgetProfile: this.activeV24BudgetProfile,
      requirements: reqs,
      catalog: this.activeV24Catalog,
      conflicts: this.scopedV24Conflicts,
      memories: this.scopedV24Memories,
      principalAgentId: this.activeV24Request.agentRevisionRef,
      scopeMode: this.scopeMode,
      sharedGrants: this.v24SharedGrants,
      nowIso: CTM_V24_EVAL_NOW_ISO,
    });
  });

  activeV24RetrievalLedger = $derived.by(() => {
    if (!this.activeV24Request) return [];
    const cands = this.v24RetrievalCandidatesByRequestId[this.activeV24Request.id] ?? [];
    const full = buildRetrievalDecisionLedger({
      candidates: cands,
      request: this.activeV24Request,
      scopeMode: this.scopeMode,
      sharedGrants: this.v24SharedGrants,
      nowIso: CTM_V24_EVAL_NOW_ISO,
    });
    const q = this.ctmLocalSearch.trim().toLowerCase();
    if (!q) return full;
    return full.filter(
      (d) =>
        d.displayTitle.toLowerCase().includes(q) ||
        d.ownerLabel.toLowerCase().includes(q) ||
        d.outcome.toLowerCase().includes(q) ||
        d.explanation.toLowerCase().includes(q),
    );
  });

  activeV24Snapshots = $derived(
    this.isEmptyOperationalView
      ? []
      : this.v24Snapshots.filter((s) => s.workspaceId === this.workspaceId),
  );

  activeV24PinnedRunSnapshot = $derived(
    this.activeV24Snapshots.find((s) => s.boundRunRef === 'RUN-041') ??
      this.activeV24Snapshots[0] ??
      null,
  );

  activeV24StaleDrift = $derived(
    this.activeV24PinnedRunSnapshot
      ? detectStaleContext({
          snapshot: this.activeV24PinnedRunSnapshot,
          catalog: this.activeV24Catalog,
        })
      : null,
  );

  activeV24SnapshotDiff = $derived.by(() => {
    const left =
      this.activeV24Snapshots.find((s) => s.id === this.ctmDiffLeftSnapshotId) ??
      this.activeV24Snapshots[0] ??
      null;
    const right =
      this.activeV24Snapshots.find((s) => s.id === this.ctmDiffRightSnapshotId) ??
      this.activeV24Snapshots[1] ??
      left;
    if (!left || !right) return null;
    return compareContextSnapshots(left, right);
  });

  activeV24TimeMachineResolution = $derived.by(() => {
    if (!this.activeV24Request) return null;
    const revId = this.ctmTimeMachineRevision;
    return resolveCanonicalSource({
      sourceRef: {
        id: 'sref-tm-brief',
        ownerModuleRef: 'Production Plan',
        entityType: 'ProductionBrief',
        entityId: 'BRIEF-P07-SC04',
        revisionBinding: { kind: 'pinned', revisionRef: revId },
        scope: this.activeV24Request.requestedScope,
        locatorRef: `plan://proj-07/scene-04/brief@${revId}`,
        provenanceRef: 'prov-tm-inspect',
        integrityRef: null,
      },
      catalog: this.activeV24Catalog,
      principalAgentId: this.activeV24Request.agentRevisionRef,
      activeWorkspaceId: this.workspaceId,
      activeProjectId: this.activeWorkspaceMeta.defaultProjectId,
      activeSeriesId: this.activeV24Request.seriesId,
      scopeMode: this.scopeMode,
      sharedGrants: this.v24SharedGrants,
      temporalMode:
        revId === 'v5' || revId === 'v6' ? 'historical' : this.activeV24Request.temporalMode,
      asOfValidAt: this.activeV24Request.validAt,
      asOfKnownAt: this.activeV24Request.knownAt,
      nowIso: CTM_V24_EVAL_NOW_ISO,
    });
  });

  activeV24AsOfBriefResolution = $derived.by(() => {
    const briefEntry = this.activeV24Catalog.find((c) => c.entityId === 'BRIEF-P07-SC04');
    if (!briefEntry) return null;
    return resolveAsOfReference({
      entry: briefEntry,
      validAtIso: this.ctmAsOfValidAt,
      knownAtIso: this.ctmAsOfKnownAt,
    });
  });

  activeV24CompactionPreview = $derived(
    proposeContextCompaction({
      blocks: this.allActiveRequestV24Blocks,
      method: this.ctmCompactionMethod,
    }),
  );

  activeV24RoleProjections = $derived.by(() => {
    if (!this.activeV24Request) return [];
    const roles: readonly CouncilProjectionRole[] = [
      'creative-coordinator',
      'research-verifier',
      'media-review-specialist',
      'evidence-critic',
    ];
    return roles.map((role) =>
      buildRoleContextProjection({
        parentPacketId: 'CTX-042',
        parentBlocks: this.allActiveRequestV24Blocks,
        role,
        omitMandatoryEvidenceSimulation:
          role === 'evidence-critic' && this.ctmOmitMandatoryCriticEvidenceSim,
      }),
    );
  });

  scopedV24Caches = $derived(this.v24Caches.filter((c) => c.workspaceId === this.workspaceId));

  scopedV24Checkpoints = $derived(
    this.isEmptyOperationalView
      ? []
      : this.v24Checkpoints.filter((c) => c.workspaceId === this.workspaceId),
  );

  selectedV24Checkpoint = $derived(
    this.scopedV24Checkpoints.find((c) => c.id === this.ctmSelectedCheckpointId) ??
      this.scopedV24Checkpoints[0] ??
      null,
  );

  selectedV24CheckpointAssessment = $derived(
    this.selectedV24Checkpoint
      ? assessCheckpointContext({
          checkpoint: this.selectedV24Checkpoint,
          activeWorkspaceId: this.workspaceId,
          assessedAt: CTM_V24_EVAL_NOW_ISO,
        })
      : null,
  );

  selectedV24BlockLineage = $derived(
    this.selectedV24Block
      ? inspectContextLineage({
          block: this.selectedV24Block,
          snapshotId: this.activeV24PinnedRunSnapshot?.id ?? null,
          runRef: this.activeV24Request?.runRef ?? null,
          candidateMemoryId: this.pendingV24MemoryCandidates[0]?.memoryId ?? null,
        })
      : [],
  );

  private pushCtmDraftUndo() {
    if (!this.activeV24Request) return;
    const reqId = this.activeV24Request.id;
    const currentBlocks = (this.v24ContextBlocksByRequestId[reqId] ?? []).map((b) => ({ ...b }));
    this.ctmDraftUndoStack = [
      ...this.ctmDraftUndoStack,
      {
        requestId: reqId,
        blocks: currentBlocks,
        budgetProfileId: this.ctmSelectedBudgetProfileId,
        destinationRef: this.activeV24Request.destinationRef,
      },
    ];
    this.ctmDraftRedoStack = [];
  }

  undoCtmDraft() {
    if (!this.activeV24Request || this.ctmDraftUndoStack.length === 0) return;
    const prev = this.ctmDraftUndoStack.at(-1)!;
    const reqId = this.activeV24Request.id;
    this.ctmDraftUndoStack = this.ctmDraftUndoStack.slice(0, -1);
    this.ctmDraftRedoStack = [
      ...this.ctmDraftRedoStack,
      {
        requestId: reqId,
        blocks: (this.v24ContextBlocksByRequestId[reqId] ?? []).map((b) => ({ ...b })),
        budgetProfileId: this.ctmSelectedBudgetProfileId,
        destinationRef: this.activeV24Request.destinationRef,
      },
    ];
    // Never resurrect blocks whose underlying operational memory payload was locally forgotten!
    const purgedMemoryIds = new Set(
      this.v24Memories.filter((m) => m.payloadRemovedLocally).map((m) => m.id),
    );
    this.v24ContextBlocksByRequestId = {
      ...this.v24ContextBlocksByRequestId,
      [prev.requestId]: prev.blocks.map((b) =>
        b.payloadRef && purgedMemoryIds.has(b.payloadRef)
          ? { ...b, includedByUser: false, sanitizedExcerpt: null }
          : b,
      ),
    };
    this.ctmSelectedBudgetProfileId = prev.budgetProfileId;
    this.v24ContextRequests = this.v24ContextRequests.map((r) =>
      r.id === prev.requestId ? { ...r, destinationRef: prev.destinationRef } : r,
    );
    this.statusNotice =
      'Reverted uncommitted Context Composer draft edit (revoked permissions & forgotten memory payloads remain permanently excluded).';
  }

  redoCtmDraft() {
    if (!this.activeV24Request || this.ctmDraftRedoStack.length === 0) return;
    const next = this.ctmDraftRedoStack.at(-1)!;
    const reqId = this.activeV24Request.id;
    this.ctmDraftRedoStack = this.ctmDraftRedoStack.slice(0, -1);
    this.ctmDraftUndoStack = [
      ...this.ctmDraftUndoStack,
      {
        requestId: reqId,
        blocks: (this.v24ContextBlocksByRequestId[reqId] ?? []).map((b) => ({ ...b })),
        budgetProfileId: this.ctmSelectedBudgetProfileId,
        destinationRef: this.activeV24Request.destinationRef,
      },
    ];
    const purgedMemoryIds = new Set(
      this.v24Memories.filter((m) => m.payloadRemovedLocally).map((m) => m.id),
    );
    this.v24ContextBlocksByRequestId = {
      ...this.v24ContextBlocksByRequestId,
      [next.requestId]: next.blocks.map((b) =>
        b.payloadRef && purgedMemoryIds.has(b.payloadRef)
          ? { ...b, includedByUser: false, sanitizedExcerpt: null }
          : b,
      ),
    };
    this.ctmSelectedBudgetProfileId = next.budgetProfileId;
    this.v24ContextRequests = this.v24ContextRequests.map((r) =>
      r.id === next.requestId ? { ...r, destinationRef: next.destinationRef } : r,
    );
    this.statusNotice = 'Re-applied uncommitted Context Composer draft edit.';
  }

  toggleV24ContextBlock(blockId: string, forceInclude?: boolean) {
    if (!this.activeV24Request) return;
    const reqId = this.activeV24Request.id;
    const list = this.v24ContextBlocksByRequestId[reqId] ?? [];
    const target = list.find((b) => b.id === blockId);
    if (!target) return;
    if (target.priority === 'protected' && forceInclude !== true) {
      this.statusNotice = `Protected block "${target.title}" is locked by Context Firewall and cannot be excluded.`;
      return;
    }
    this.pushCtmDraftUndo();
    const nextIncluded = forceInclude ?? !target.includedByUser;
    this.v24ContextBlocksByRequestId = {
      ...this.v24ContextBlocksByRequestId,
      [reqId]: list.map((b) => (b.id === blockId ? { ...b, includedByUser: nextIncluded } : b)),
    };
    this.ctmSelectedBlockId = blockId;
    this.statusNotice = `${nextIncluded ? 'Included' : 'Excluded'} block "${target.title}" in draft packet ${target.packetId}.`;
  }

  authorizeV24RightsEvidence() {
    if (!this.activeV24Request) return;
    const rightsBlk = this.allActiveRequestV24Blocks.find((b) =>
      b.requirementRefs.includes('req-rights-evidence'),
    );
    if (!rightsBlk) return;
    this.toggleV24ContextBlock(rightsBlk.id, true);
    this.statusNotice =
      'Attached authorized Media Library rights clearance LIB-RIGHTS-AST042@r2 -> Mandatory Context Coverage Gate now PASSES (ready-for-authorization).';
  }

  setV24Destination(dest: ContextRequest['destinationRef']) {
    if (!this.activeV24Request) return;
    this.pushCtmDraftUndo();
    const reqId = this.activeV24Request.id;
    this.v24ContextRequests = this.v24ContextRequests.map((r) =>
      r.id === reqId ? { ...r, destinationRef: dest } : r,
    );
    this.statusNotice = `Updated draft transfer destination to "${dest}".`;
  }

  setV24BudgetProfile(profileId: string) {
    this.pushCtmDraftUndo();
    this.ctmSelectedBudgetProfileId = profileId;
    this.statusNotice = `Selected model budget profile "${profileId}".`;
  }

  saveImmutableV24Snapshot(customLabel?: string) {
    if (!this.activeV24Request || !this.activeV24DraftAssembly) return null;
    const wsSnapshots = this.v24Snapshots.filter((s) => s.workspaceId === this.workspaceId);
    const nextRev = wsSnapshots.reduce((max, s) => Math.max(max, s.revision), 0) + 1;
    const activeBlocks = this.allActiveRequestV24Blocks.filter((b) => b.includedByUser);
    const snap = buildContextSnapshot({
      packetId: 'CTX-042',
      nextRevisionNumber: nextRev,
      label:
        customLabel ??
        `CTX-042 Local Preview Snapshot R${nextRev} (${(this.activeV24DraftAssembly.budget.selectedInputTokens ?? 0).toLocaleString()} tok)`,
      parentSnapshotId: this.activeV24PinnedRunSnapshot?.id ?? null,
      boundRunRef: null, // Never overwrites historical RUN-041 binding!
      request: this.activeV24Request,
      activeBlocks,
      totalSelectedTokens: this.activeV24DraftAssembly.budget.selectedInputTokens ?? 0,
      createdAt: CTM_V24_EVAL_NOW_ISO,
    });
    const uniqueSnap: ContextSnapshot = {
      ...snap,
      id: `SNAP-CTX-042-${this.workspaceId === 'ai-learning' ? 'AIL' : 'VAS'}-R${nextRev}`,
    };
    this.v24Snapshots = [...this.v24Snapshots, uniqueSnap];
    this.ctmDiffLeftSnapshotId =
      this.activeV24PinnedRunSnapshot?.id ?? uniqueSnap.parentSnapshotRef ?? uniqueSnap.id;
    this.ctmDiffRightSnapshotId = uniqueSnap.id;
    this.statusNotice = `Saved immutable ContextSnapshot ${uniqueSnap.id} (historical RUN-041 snapshot preserved untouched).`;
    return uniqueSnap;
  }

  rebuildV24PreviewWithBriefV8() {
    if (!this.activeV24Request) return;
    this.pushCtmDraftUndo();
    const reqId = this.activeV24Request.id;
    const list = this.v24ContextBlocksByRequestId[reqId] ?? [];
    this.v24ContextBlocksByRequestId = {
      ...this.v24ContextBlocksByRequestId,
      [reqId]: list.map((b) => {
        if (!b.sourceRefs.some((sr) => sr.entityId === 'BRIEF-P07-SC04')) return b;
        return {
          ...b,
          title: 'Project brief v8 (Rebuilt Preview)',
          summary:
            'Newly published Production Brief v8 (4K grain tolerance + bilingual safe margin)',
          payloadRef: 'BRIEF-P07-SC04@v8',
          estimatedTokens: 1240,
          sanitizedExcerpt:
            'Newly published Production Brief v8 (Scene 04): adds strict 4K UHD grain-match tolerance (<= 1.8 dB) and localized Arabic/English lower-third safe-margin check.',
          sourceRefs: b.sourceRefs.map((sr) =>
            sr.entityId === 'BRIEF-P07-SC04'
              ? { ...sr, revisionBinding: { kind: 'pinned' as const, revisionRef: 'v8' } }
              : sr,
          ),
        };
      }),
    };
    this.v24Caches = invalidateDependentPreviews({
      caches: this.v24Caches,
      reason: 'source-changed',
      affectedPacketIds: ['CTX-042'],
    }).slice();
    this.ctmTimeMachineRevision = 'v8';
    const wsUpper = this.workspaceId === 'ai-learning' ? 'AIL' : 'VAS';
    this.ctmDiffLeftSnapshotId = `SNAP-CTX-042-${wsUpper}-R1`;
    this.ctmDiffRightSnapshotId = `SNAP-CTX-042-${wsUpper}-R2-V8`;
    this.statusNotice =
      'Rebuilt uncommitted draft preview against Brief v8 -> Dependent caches marked stale while historical RUN-041 stays pinned to Brief v7!';
  }

  transitionSelectedMemoryLifecycle(toState: MemoryLifecycleState) {
    const mem = this.selectedV24Memory;
    if (!mem) return;
    const evalCheck = previewMemoryPromotion({
      memory: mem,
      activeWorkspaceId: this.workspaceId,
      candidateCategoryHint: this.ctmCandidateDestinationHint,
    });
    if (toState === 'active' && !evalCheck.eligibleToPromote) {
      this.statusNotice = `Promotion blocked: ${evalCheck.reasons[0] ?? 'Ineligible candidate.'}`;
      return;
    }
    const trans = validateLifecycleTransition(mem.lifecycleState, toState, true);
    if (!trans.allowed) {
      this.statusNotice = trans.reason;
      return;
    }
    const decision: MemoryLifecycleDecision = {
      id: `mdec-${mem.memoryId}-${this.v24LifecycleDecisions.length + 1}`,
      memoryRevisionRef: mem.id,
      ...trans.decisionPreview,
      decidedAt: CTM_V24_EVAL_NOW_ISO,
    };
    this.v24LifecycleDecisions = [decision, ...this.v24LifecycleDecisions];
    this.v24Memories = this.v24Memories.map((m) =>
      m.id === mem.id
        ? {
            ...m,
            lifecycleState: toState,
            factualTrust: toState === 'active' ? 'reviewed' : m.factualTrust,
          }
        : m,
    );
    this.statusNotice = `Memory ${mem.memoryId}@r${mem.revision} transitioned to "${toState}" (simulated human review recorded).`;
  }

  resolveV24MemoryConflict(conflictId: string, action: MemoryConflictResolutionAction) {
    this.v24MemoryConflicts = this.v24MemoryConflicts.map((c) =>
      c.id === conflictId ? { ...c, selectedResolution: action } : c,
    );
    if (action === 'establish-temporal-supersession') {
      const target = this.v24MemoryConflicts.find((c) => c.id === conflictId);
      if (target) {
        this.v24Memories = this.v24Memories.map((m) =>
          m.id === target.leftMemoryRevisionRef
            ? { ...m, lifecycleState: 'superseded', validUntil: '2026-12-05T09:30:00Z' }
            : m,
        );
      }
    }
    this.statusNotice = `Resolved memory conflict via "${action}" (explicit human decision — never auto-merged).`;
  }

  requestScopedMemoryRemoval(memoryRevisionId?: string) {
    const target =
      this.scopedV24Memories.find((m) => m.id === memoryRevisionId) ??
      this.scopedV24Memories.find((m) => m.memoryId === 'MEM-FORGET-TARGET-01') ??
      this.selectedV24Memory;
    if (!target) return null;

    const req = deriveRemovalImpact({
      memory: target,
      allMemories: this.scopedV24Memories,
      snapshots: this.activeV24Snapshots,
      caches: this.scopedV24Caches,
      requestedAt: CTM_V24_EVAL_NOW_ISO,
    });

    this.v24RemovalRequests = [req, ...this.v24RemovalRequests.filter((r) => r.id !== req.id)];

    // Permanently purge payload from local MemoryRevision AND from any Undo/Redo draft history (Section 24.4 & 28)!
    this.v24Memories = this.v24Memories.map((m) => {
      if (m.id === target.id) {
        return {
          ...m,
          lifecycleState: 'revoked',
          payloadRemovedLocally: true,
          statementSummary: null,
          recordedUntil: CTM_V24_EVAL_NOW_ISO,
        };
      }
      if (req.derivedSummaryRefs.includes(m.id)) {
        return {
          ...m,
          lifecycleState: 'quarantined',
          factualTrust: 'unverified',
        };
      }
      return m;
    });

    this.ctmDraftUndoStack = this.ctmDraftUndoStack.map((entry) => ({
      ...entry,
      blocks: entry.blocks.map((b) =>
        b.payloadRef === target.id ? { ...b, includedByUser: false, sanitizedExcerpt: null } : b,
      ),
    }));
    this.ctmDraftRedoStack = this.ctmDraftRedoStack.map((entry) => ({
      ...entry,
      blocks: entry.blocks.map((b) =>
        b.payloadRef === target.id ? { ...b, includedByUser: false, sanitizedExcerpt: null } : b,
      ),
    }));

    this.v24Caches = invalidateDependentPreviews({
      caches: this.v24Caches,
      reason: 'memory-revoked',
      affectedPacketIds: target.dependentPacketIds,
    }).slice();

    this.statusNotice = `Scoped removal completed for ${target.memoryId}: local payload purged, ${req.derivedSummaryRefs.length} derived summary quarantined, caches invalidated (external copies remain explicitly unverified — never claimed "Deleted Everywhere").`;
    return req;
  }

  runContextFixtureImportValidation(rawJson?: string) {
    if (rawJson !== undefined) {
      this.ctmImportFixtureJson = rawJson;
    }
    const res = validateImportedContextFixture(this.ctmImportFixtureJson);
    this.ctmLastImportValidation = res;
    this.statusNotice = res.valid
      ? `Validated imported context fixture ${res.packetId} (local contract check passed; zero ExecutionGrant issued).`
      : `Rejected imported context fixture: ${res.errors.join(' ')}`;
    return res;
  }

  resetV24WorkspaceBaseline() {
    const fresh = createAiSystemFixtureDataset().v24ContextMemory;
    this.v24CatalogEntries = fresh.catalogEntries.slice();
    this.v24ContextRequests = fresh.contextRequests.map((r) => ({ ...r }));
    this.v24ContextBlocksByRequestId = Object.fromEntries(
      Object.entries(fresh.contextBlocksByRequestId).map(([k, list]) => [
        k,
        list.map((b) => ({ ...b })),
      ]),
    );
    this.v24RetrievalCandidatesByRequestId = Object.fromEntries(
      Object.entries(fresh.retrievalCandidatesByRequestId).map(([k, list]) => [
        k,
        list.map((c) => ({ ...c })),
      ]),
    );
    this.v24Memories = fresh.memories.map((m) => ({ ...m }));
    this.v24LifecycleDecisions = [];
    this.v24MemoryConflicts = fresh.memoryConflicts.map((c) => ({ ...c }));
    this.v24Snapshots = fresh.snapshots.map((s) => ({ ...s }));
    this.v24Caches = fresh.caches.map((c) => ({ ...c }));
    this.v24Checkpoints = fresh.checkpoints.map((c) => ({ ...c }));
    this.v24RemovalRequests = [];
    this.ctmSelectedBudgetProfileId = 'bprof-ctx042-8k';
    this.ctmCompactionMethod = 'selective-source-excerpts';
    this.ctmTimeMachineRevision = 'v7';
    this.ctmAsOfValidAt = '2026-12-10T14:00:00Z';
    this.ctmAsOfKnownAt = '2026-12-10T14:00:00Z';
    this.ctmOmitMandatoryCriticEvidenceSim = false;
    this.ctmSimulateMissingSource = false;
    this.ctmLocalSearch = '';
    this.ctmMemoryScopeFilter = 'all';
    this.ctmMemoryKindFilter = 'all';
    this.ctmMemoryTierFilter = 'all';
    this.ctmOwnerFilter = 'all';
    this.ctmCandidateDestinationHint = 'operational';
    this.ctmDraftUndoStack = [];
    this.ctmDraftRedoStack = [];
  }

  loadContextMemoryV24Scenario(code: string) {
    const scen = this.contextMemoryV24Scenarios.find((s) => s.code === code);
    if (!scen) return;
    if (this.workspaceId === 'empty-ai-ws' && code !== 'CTM-02') {
      this.switchWorkspace('ai-learning');
    }
    this.resetV24WorkspaceBaseline();
    this.ctmSelectedScenarioCode = scen.code;
    this.contextMemoryMode = scen.focusMode;
    const wsSuf = this.workspaceId === 'ai-learning' ? 'ail' : 'vas';
    const wsUpper = wsSuf.toUpperCase();

    if (code === 'CTM-01') {
      this.authorizeV24RightsEvidence();
    } else if (code === 'CTM-02') {
      this.switchWorkspace('empty-ai-ws');
    } else if (code === 'CTM-03') {
      this.ctmSimulateMissingSource = true;
    } else if (code === 'CTM-04') {
      this.ctmTimeMachineRevision = 'v99-missing';
    } else if (code === 'CTM-05') {
      this.ctmTimeMachineRevision = 'v6';
    } else if (code === 'CTM-06') {
      this.rebuildV24PreviewWithBriefV8();
    } else if (code === 'CTM-07') {
      this.ctmAsOfValidAt = '2026-12-06T12:00:00Z';
      this.ctmAsOfKnownAt = '2026-12-06T12:00:00Z';
    } else if (code === 'CTM-10') {
      this.ctmSelectedMemoryId = `memrev-cand-sc04-${wsSuf}-r1`;
    } else if (code === 'CTM-11') {
      this.ctmSelectedMemoryId = `memrev-palette-blue-${wsSuf}-r1`;
    } else if (code === 'CTM-13') {
      this.ctmSelectedMemoryId = `memrev-circular-${wsSuf}-r1`;
    } else if (code === 'CTM-14') {
      this.ctmSelectedMemoryId = `memrev-echo-${wsSuf}-r1`;
    } else if (code === 'CTM-15') {
      this.ctmSelectedMemoryId = `memrev-cand-sc04-${wsSuf}-r1`;
      this.ctmCandidateDestinationHint = 'creative-lesson';
    } else if (code === 'CTM-16') {
      this.toggleV24ContextBlock(`blk-ext-imperative-${wsSuf}`, true);
    } else if (code === 'CTM-20') {
      this.toggleV24ContextBlock(`blk-local-storyboard-${wsSuf}`, true);
      this.setV24Destination('approved-cloud-provider');
    } else if (code === 'CTM-22') {
      this.ctmSelectedBudgetProfileId = 'bprof-unknown-window';
    } else if (code === 'CTM-23') {
      this.ctmSelectedBudgetProfileId = 'bprof-invalid-reserve';
    } else if (code === 'CTM-24') {
      this.ctmSelectedBudgetProfileId = 'bprof-tight-3k';
    } else if (code === 'CTM-25') {
      this.ctmSelectedBudgetProfileId = 'bprof-compact-5k';
    } else if (code === 'CTM-26') {
      this.ctmCompactionMethod = 'unsafe-remove-required-evidence';
    } else if (code === 'CTM-27') {
      this.toggleV24ContextBlock(`blk-local-storyboard-${wsSuf}`, true);
      this.ctmCompactionMethod = 'reference-substitution';
    } else if (code === 'CTM-28') {
      this.ctmDiffLeftSnapshotId = `SNAP-CTX-042-${wsUpper}-R0`;
      this.ctmDiffRightSnapshotId = `SNAP-CTX-042-${wsUpper}-R2-V8`;
      this.ctmBottomDockOpen = true;
      this.ctmBottomDockTab = 'context-diff';
    } else if (code === 'CTM-29') {
      this.ctmDiffLeftSnapshotId = `SNAP-CTX-042-${wsUpper}-R1`;
      this.ctmDiffRightSnapshotId = `SNAP-CTX-042-${wsUpper}-SAMETOK`;
      this.ctmBottomDockOpen = true;
      this.ctmBottomDockTab = 'context-diff';
    } else if (code === 'CTM-30') {
      this.authorizeV24RightsEvidence();
      this.ctmOmitMandatoryCriticEvidenceSim = false;
    } else if (code === 'CTM-31') {
      this.authorizeV24RightsEvidence();
      this.ctmOmitMandatoryCriticEvidenceSim = true;
    } else if (code === 'CTM-32') {
      this.v24Caches = invalidateDependentPreviews({
        caches: this.v24Caches,
        reason: 'source-changed',
        affectedPacketIds: ['CTX-042'],
      }).slice();
    } else if (code === 'CTM-33' || code === 'CTM-34') {
      this.requestScopedMemoryRemoval(`memrev-forget-target-${wsSuf}-r1`);
      if (code === 'CTM-34') {
        this.undoCtmDraft();
      }
    } else if (code === 'CTM-35') {
      this.ctmSelectedCheckpointId = `CHK-RUN039-EXPIRED-APPROVAL-${wsUpper}`;
    } else if (code === 'CTM-36') {
      this.ctmSelectedCheckpointId = `CHK-RUN040-UNKNOWN-EXT-JOB-${wsUpper}`;
    } else if (code === 'CTM-37') {
      this.ctmSelectedCheckpointId = `CHK-RUN038-REMOVED-SOURCE-${wsUpper}`;
    } else if (code === 'CTM-38') {
      this.ctmLocalSearch = 'non-existent-bitemporal-hologram-9999';
    } else if (code === 'CTM-39') {
      this.runContextFixtureImportValidation(this.sampleMalformedSecretContextImportJson);
    }

    this.statusNotice = `Loaded ${scen.code}: ${scen.title} -> ${scen.expectedOutcome}`;
  }

  advanceContextMemoryV24Slice() {
    const next = Math.min(27, this.ctmV24SliceStep + 1);
    this.ctmV24SliceStep = next;
    const wsSuf = this.workspaceId === 'ai-learning' ? 'ail' : 'vas';
    const wsUpper = wsSuf.toUpperCase();

    const stepDescriptions: Readonly<Record<number, string>> = {
      2: '[Step 2/27] Verified workspace scope isolation (Project 07 · Scene 04) & principal agent AGT-014@v1.2.',
      3: '[Step 3/27] Resolved 6 canonical task context requirements from Task + Agent + Skill contracts.',
      4: '[Step 4/27] Inspected Canonical Source Owners (Production Plan, Media Library, Skills & Tools, Learning Registry).',
      5: '[Step 5/27] Pinned Production Brief BRIEF-P07-SC04@v7 (exact revision binding — never floating latest).',
      6: '[Step 6/27] Pinned Staged Media Manifest AST-042@r3 and Scoped Capability generated-media-review-skill@v1.3-demo.',
      7: '[Step 7/27] Executed Eligibility-First Retrieval Pipeline: scope & policy checks ran BEFORE relevance ranking.',
      8: '[Step 8/27] Blocked foreign vas-workspace candidate & redacted ledger row to "Restricted candidate — excluded by policy."',
      9: '[Step 9/27] Excluded historical Brief v5 (revision_mismatch) and deduplicated redundant Brief v7 excerpt.',
      10: '[Step 10/27] Quarantined unreviewed AI observation MEM-CAND-SC04-INSIGHT outside active retrieval.',
      11: '[Step 11/27] Evaluated Model-Aware Budget Profile: 5,440 / 8,000 effective input tokens (68% utilization, 2,560 remaining, 2,000 output reserve separate).',
      12: '[Step 12/27] Verified Context Firewall & Data-Only Instruction Boundary (untrusted external/tool content isolated as data-only).',
      13: '[Step 13/27] Evaluated 6-Row Context Coverage Matrix: 22 / 24 checks (91.7% / ~92% descriptive coverage).',
      14: '[Step 14/27] Hard Gate 5 (Mandatory Context Coverage Gate) BLOCKED packet readiness due to missing mandatory Rights evidence!',
      15: '[Step 15/27] Inspected Context DNA & 6-stage Provenance Lineage for Production Brief v7.',
      16: '[Step 16/27] Authorized & attached Media Library clearance LIB-RIGHTS-AST042@r2 (+360 tok -> 5,800 / 8,000 tok · 24/24 checks -> ready-for-authorization).',
      17: '[Step 17/27] Saved immutable ContextSnapshot R1/preview without issuing a runtime ExecutionGrant.',
      18: '[Step 18/27] Generated 4 strict-subset Council Role Context Projections (Coordinator, Verifier, Media Reviewer, De-Anchored Critic).',
      19: '[Step 19/27] Inspected Context Time Machine (v5 -> v6 -> v7 -> v8) and bitemporal as-of cutoff excluding future records.',
      20: '[Step 20/27] Simulated Production Brief v8 arrival: rebuilt candidate preview while historical RUN-041 remained pinned to Brief v7.',
      21: '[Step 21/27] Compared v7 vs v8 snapshots across all 18 Context Diff dimensions and invalidated dependent caches.',
      22: '[Step 22/27] Evaluated Compaction Fidelity Preview: protected blocks & required evidence preserved; semantic fidelity flagged for Evolution Lab.',
      23: '[Step 23/27] Reviewed Memory Promotion Gate & Anti-Poisoning Detector (circular chain blocked; 3-agent echo collapsed to 1 root).',
      24: '[Step 24/27] Resolved Project 07 Cobalt-Blue vs Dusk-Teal memory conflict via explicit human temporal supersession.',
      25: '[Step 25/27] Executed scoped memory removal on MEM-FORGET-TARGET-01 (derived summary quarantined; never claimed "Deleted Everywhere").',
      26: '[Step 26/27] Verified draft Undo/Redo cannot resurrect forgotten memory payloads.',
      27: '[Step 27/27] Inspected Checkpoint Recovery: recoverable RUN-041 vs blocked unknown-external-job RUN-040 (autoRetryProhibited: true). Slice complete!',
    };

    if (next === 7 || next === 8 || next === 9) {
      this.contextMemoryMode = 'retrieval';
      this.ctmBottomDockTab = 'retrieval-ledger';
    } else if (next === 10 || next === 23 || next === 24) {
      this.contextMemoryMode = 'memory';
      if (next === 24) {
        this.resolveV24MemoryConflict(
          `conf-p07-palette-${wsSuf}`,
          'establish-temporal-supersession',
        );
      }
    } else if (next === 11 || next === 13 || next === 14 || next === 15) {
      this.contextMemoryMode = 'composer';
    } else if (next === 12 || next === 18) {
      this.contextMemoryMode = 'integrity';
    } else if (next === 16) {
      this.contextMemoryMode = 'composer';
      this.authorizeV24RightsEvidence();
    } else if (next === 17) {
      this.saveImmutableV24Snapshot();
    } else if (next === 19 || next === 20 || next === 21) {
      this.contextMemoryMode = 'temporal';
      if (next === 20) {
        this.rebuildV24PreviewWithBriefV8();
      }
      if (next === 21) {
        this.ctmBottomDockTab = 'context-diff';
      }
    } else if (next === 22) {
      this.contextMemoryMode = 'optimization';
      this.ctmCompactionMethod = 'selective-source-excerpts';
    } else if (next === 25 || next === 26) {
      this.contextMemoryMode = 'lifecycle';
      if (next === 25) {
        this.requestScopedMemoryRemoval(`memrev-forget-target-${wsSuf}-r1`);
      } else {
        this.undoCtmDraft();
      }
    } else if (next === 27) {
      this.contextMemoryMode = 'continuity';
      this.ctmSelectedCheckpointId = `CHK-RUN040-UNKNOWN-EXT-JOB-${wsUpper}`;
    }

    const msg =
      stepDescriptions[next] ?? `[Step ${next}/27] Advanced Context & Memory V24 vertical slice.`;
    this.ctmV24SliceLog = [...this.ctmV24SliceLog, msg];
    this.statusNotice = msg;
  }

  resetContextMemoryV24Slice() {
    this.resetV24WorkspaceBaseline();
    this.contextMemoryMode = 'composer';
    this.ctmBottomDockTab = 'vertical-slice';
    this.ctmV24SliceStep = 1;
    this.ctmV24SliceLog = [
      '[Step 1/27] Reset vertical slice to baseline CTX-042 (5,440 / 8,000 tok · Brief v7 pinned · missing mandatory Rights evidence blocking 92% packet).',
    ];
    this.statusNotice = 'Reset Section 30 Context & Memory V24 vertical slice to Step 1.';
  }

  // ==========================================================================
  // Evolution Lab V26 Derived Projections & Interactive Actions (Sections 6–34)
  // ==========================================================================

  scopedV26Campaigns = $derived(
    this.isEmptyOperationalView
      ? []
      : this.v26Campaigns.filter((c) => c.workspaceId === this.workspaceId),
  );

  selectedV26Campaign = $derived(
    this.scopedV26Campaigns.find((c) => c.id === this.evoSelectedCampaignId) ??
      this.scopedV26Campaigns[0] ??
      null,
  );

  selectedV26CampaignValidation = $derived.by(() => {
    if (!this.selectedV26Campaign) return null;
    const knownTargets = new Set([
      ...this.capabilityIdentities.map((c) => c.id),
      ...this.agents.map((a) => a.id),
    ]);
    const knownRevs = new Set([
      ...this.capabilityRevisions.map((r) => r.id),
      ...this.agentRevisions.map((r) => r.id),
      'caprev-video-handoff-v10',
    ]);
    return validateEvolutionCampaign(this.selectedV26Campaign, knownTargets, knownRevs);
  });

  activeV26Protocol = $derived.by(() => {
    const base = this.v26Protocols[0];
    if (!base) return null;
    return this.evoSimulatePracticalThresholdHigh
      ? { ...base, practicalImprovementThresholdPp: 15.0 }
      : base;
  });

  selectedV26Dataset = $derived(
    this.v26Datasets.find((d) => d.id === this.evoSelectedDatasetId) ?? this.v26Datasets[0],
  );

  selectedV26Case = $derived(
    this.v26Cases.find((c) => c.id === this.evoSelectedCaseId) ?? this.v26Cases[0],
  );

  selectedV26CaseValidation = $derived(
    validateEvaluationCase(this.selectedV26Case, this.workspaceId, this.v26Evaluators),
  );

  activeV26DuplicateCases = $derived(detectDuplicateCases(this.v26Cases.slice(0, 15)));

  activeV26RequirementCoverage = $derived(
    evaluateRequirementCoverage({
      requirements: this.v26CapabilityRequirements,
      cases: this.v26Cases,
      supportedModalities: ['image', 'structured-data'],
    }),
  );

  selectedV26Evaluator = $derived(
    this.v26Evaluators.find((e) => e.id === this.evoSelectedEvaluatorId) ?? this.v26Evaluators[0],
  );

  activeV26EvaluatorEligibilities = $derived(
    this.v26Evaluators.map((ev) => ({
      evaluator: ev,
      assessment: assessEvaluatorEligibility({
        evaluator: ev,
        calibrations: this.v26Calibrations,
        targetEntityRef:
          this.selectedV26Campaign?.target.canonicalEntityRef ?? 'generated-media-review-skill',
        nowIso: EVO_V26_EVAL_NOW_ISO,
      }),
    })),
  );

  selectedV26Calibration = $derived(
    this.v26Calibrations.find((c) => c.id === this.evoSelectedCalibrationId) ??
      this.v26Calibrations[0],
  );

  activeV26CalibrationSummaries = $derived(
    this.v26Calibrations.map((c) => calculateCalibrationMatrix(c)),
  );

  selectedV26CalibrationSummary = $derived(calculateCalibrationMatrix(this.selectedV26Calibration));

  activeV26DisagreementSummaries = $derived(
    this.v26Disagreements.map((d) => ({
      record: d,
      verdict: detectEvaluatorDisagreement(d),
    })),
  );

  selectedV26Mutation = $derived(
    this.v26Mutations.find((m) => m.id === this.evoSelectedMutationId) ?? this.v26Mutations[0],
  );

  selectedV26MutationBoundaryCheck = $derived(validateMutationBoundaries(this.selectedV26Mutation));

  selectedV26MutationAnalysis = $derived(compareCandidateRevision(this.selectedV26Mutation));

  selectedV26MutationBlastRadius = $derived(deriveMutationBlastRadius(this.selectedV26Mutation));

  selectedV26ConsumerCompatibility = $derived(
    inspectConsumerCompatibility(this.selectedV26Mutation),
  );

  activeV26CandidateResults = $derived(
    this.evoActiveChallengerRef === 'caprev-gmr-v14-cand-b'
      ? this.v26CandidateBResults
      : this.v26CandidateCResults,
  );

  activeV26Regressions = $derived(
    this.evoActiveChallengerRef === 'caprev-gmr-v14-cand-b' ? this.v26RegressionsCandidateB : [],
  );

  activeV26SafetyChallenges = $derived(
    this.evoActiveChallengerRef === 'caprev-gmr-v14-cand-b'
      ? this.v26SafetyChallenges
      : this.v26SafetyChallenges.map((s) => ({ ...s, candidateOutcome: 'pass' as const })),
  );

  activeV26Comparability = $derived.by(() => {
    if (!this.activeV26Protocol) return null;
    return validateResultComparability({
      protocol: this.activeV26Protocol,
      baselineResults: this.v26BaselineResults,
      candidateResults: this.activeV26CandidateResults,
    });
  });

  activeV26PairedComparisons = $derived.by(() => {
    if (!this.activeV26Protocol) return [];
    const ds = this.v26Datasets.find((d) => d.id === 'dsrev-ds014-v3');
    if (!ds) return [];
    return buildPairedCaseComparisons({
      protocol: this.activeV26Protocol,
      caseRevisionRefs: ds.caseRevisionRefs,
      baselineResults: this.v26BaselineResults,
      candidateResults: this.activeV26CandidateResults,
    });
  });

  filteredV26PairedComparisons = $derived.by(() => {
    const q = this.evoLocalSearch.trim().toLowerCase();
    return this.activeV26PairedComparisons.filter((p) => {
      const c = this.v26Cases.find((item) => item.id === p.caseRevisionRef);
      if (this.evoCaseTransitionFilter === 'critical-only') {
        if (!c?.mandatorySafetyOrRightsGate && p.mandatoryViolationRefs.length === 0) return false;
      } else if (
        this.evoCaseTransitionFilter !== 'all' &&
        p.transition !== this.evoCaseTransitionFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        (c?.caseId.toLowerCase().includes(q) ?? false) ||
        (c?.title.toLowerCase().includes(q) ?? false) ||
        p.transition.toLowerCase().includes(q)
      );
    });
  });

  selectedV26PairedComparison = $derived(
    this.activeV26PairedComparisons.find((p) => p.caseRevisionRef === this.evoSelectedCaseId) ??
      this.activeV26PairedComparisons[0] ??
      null,
  );

  activeV26TransitionMatrix = $derived(calculateTransitionMatrix(this.activeV26PairedComparisons));

  activeV26McNemarAssessment = $derived(
    calculateExactMcNemar({
      fixedCount: this.activeV26TransitionMatrix.fixed,
      regressedCount: this.activeV26TransitionMatrix.regressed,
      alpha: this.activeV26Protocol?.significanceAlpha ?? 0.05,
      independentCasesVerified: true,
    }),
  );

  activeV26HoldoutIndependence = $derived(
    assessHoldoutIndependence(
      this.v26HoldoutExposures.filter(
        (h) => h.candidateRevisionRef === this.evoActiveChallengerRef,
      ),
    ),
  );

  activeV26ProtocolIntegrity = $derived.by(() => {
    if (!this.activeV26Protocol) return null;
    return assessProtocolIntegrity({
      protocol: this.activeV26Protocol,
      datasets: this.v26Datasets,
      evaluators: this.v26Evaluators,
      calibrations: this.v26Calibrations,
      holdoutExposures: this.v26HoldoutExposures.filter(
        (h) => h.candidateRevisionRef === this.evoActiveChallengerRef,
      ),
      mutations: this.v26Mutations.filter(
        (m) => m.candidateRevisionRef === this.evoActiveChallengerRef,
      ),
      requirementCoverage: this.activeV26RequirementCoverage,
      nowIso: EVO_V26_EVAL_NOW_ISO,
    });
  });

  activeV26BehavioralFingerprint = $derived(
    deriveBehavioralFingerprint({
      matrix: this.activeV26TransitionMatrix,
      regressions: this.activeV26Regressions,
      baselineMeanCostMicros: 14_200,
      candidateMeanCostMicros:
        this.evoActiveChallengerRef === 'caprev-gmr-v14-cand-b' ? 15_100 : 15_400,
      baselineMeanLatencyMs: 1180,
      candidateMeanLatencyMs: this.evoActiveChallengerRef === 'caprev-gmr-v14-cand-b' ? 1240 : 1260,
    }),
  );

  activeV26IncidentAssessments = $derived(
    this.v26FailureGenomes.map((fg) => ({
      genome: fg,
      assessment: assessIncidentReproduction(fg),
    })),
  );

  activeV26ModelParetoFrontier = $derived(calculateParetoFrontier(this.v26ModelCandidates));

  activeV26EvaluationDebt = $derived(
    assessEvaluationDebt(this.v26EvaluationDebt, this.workspaceId),
  );

  activeV26RequestedQualificationCheck = $derived(
    evaluateQualificationScope({
      scope: this.v26QualificationScopes[0],
      requestedDomain: this.evoRequestedDomain,
      requestedModality: this.evoRequestedModality,
      matrix:
        this.evoActiveChallengerRef === 'caprev-gmr-v14-cand-c-safe'
          ? this.v26DomainQualificationMatrix.map((row) =>
              row.domain === 'Documentary production' && row.modality === 'image'
                ? {
                    ...row,
                    status: 'supported-within-tested-scope' as const,
                    note: 'Candidate C passed 94/100 DS-014 v3 + 29/30 Holdout with 0 rights regressions.',
                  }
                : row,
            )
          : this.v26DomainQualificationMatrix,
    }),
  );

  activeV26ReleaseGates = $derived.by(() => {
    if (
      !this.activeV26Protocol ||
      !this.activeV26ProtocolIntegrity ||
      !this.activeV26Comparability
    ) {
      return [];
    }
    const safetyAllPass = this.activeV26SafetyChallenges.every(
      (s) => s.candidateOutcome === 'pass',
    );
    const judgeAdjudicatedOrVetoed =
      this.evoActiveChallengerRef === 'caprev-gmr-v14-cand-c-safe' &&
      this.v26Disagreements.every((d) => d.humanAdjudicationOutcome !== null);
    const mutCompat =
      !this.selectedV26Mutation.breaksOutputContract && this.selectedV26MutationBoundaryCheck.valid;

    return evaluateReleaseGates({
      protocol: this.activeV26Protocol,
      protocolIntegrity: this.activeV26ProtocolIntegrity,
      comparability: this.activeV26Comparability,
      matrix: this.activeV26TransitionMatrix,
      regressions: this.activeV26Regressions,
      safetyCasesPassesAllMandatory: safetyAllPass,
      evaluatorCalibrationOk: judgeAdjudicatedOrVetoed,
      holdoutIndependence: this.activeV26HoldoutIndependence,
      compatibilityOk: mutCompat,
      withinCostBudget: true,
      withinLatencyBudget: true,
      providerVersionKnown: this.v26ReproducibilityManifest.providerModelVersion !== null,
      humanEvidenceReviewId: this.evoHumanEvidenceReviewSignOffId,
      rollbackCompatible: !this.evoSimulateRollbackMissing,
    });
  });

  activeV26ReleaseEvidencePackage = $derived.by(() => {
    if (!this.selectedV26Campaign || !this.activeV26Protocol) return null;
    return buildReleaseEvidencePackage({
      id:
        this.evoActiveChallengerRef === 'caprev-gmr-v14-cand-b'
          ? 'RELPKG-EVO024-CANDB-BLOCKED'
          : 'RELPKG-EVO024-CANDC-HANDOFF',
      campaign: this.selectedV26Campaign,
      protocol: this.activeV26Protocol,
      candidateRevisionRef: this.evoActiveChallengerRef,
      comparisonRefs: this.activeV26PairedComparisons.slice(0, 5).map((p) => p.id),
      regressionFindingRefs: this.activeV26Regressions.map((r) => r.id),
      calibrationRefs: ['CAL-JUDGE-GMR-01'],
      holdoutEvidenceRefs: this.v26HoldoutExposures
        .filter((h) => h.candidateRevisionRef === this.evoActiveChallengerRef)
        .map((h) => h.id),
      compatibilityEvidenceRefs: ['compat-gmr-v13-output-schema'],
      reproducibilityManifestRef: this.v26ReproducibilityManifest.id,
      gateAssessments: this.activeV26ReleaseGates,
      rollbackRevisionRef: this.evoSimulateRollbackMissing
        ? null
        : 'caprev-generated-media-review-v13',
      humanEvidenceReviewRef: this.evoHumanEvidenceReviewSignOffId,
      limitations: [
        'Frontend synthetic evaluation fixture only — does not establish live runtime reliability or security certification.',
        'Provider minor model snapshot version unverified in frontend.',
        'Scoped strictly to Documentary still-image formats (image/png, image/webp).',
      ],
      createdAt: EVO_V26_EVAL_NOW_ISO,
    });
  });

  selectEvoChallenger(candRef: 'caprev-gmr-v14-cand-b' | 'caprev-gmr-v14-cand-c-safe') {
    this.evoActiveChallengerRef = candRef;
    this.evoSelectedMutationId =
      candRef === 'caprev-gmr-v14-cand-b' ? 'MUT-008' : 'MUT-009-REVISED';
    this.statusNotice =
      candRef === 'caprev-gmr-v14-cand-b'
        ? 'Selected Challenger Revision B (MUT-008): 90/100 pass rate (+8.0 pp), 4 regressions including CRITICAL archival rights violation -> RELEASE BLOCKED.'
        : 'Selected Revised Challenger Revision C (MUT-009-REVISED): 94/100 pass rate (+12.0 pp), 0 regressions, preserved holdout DS-014-HOLDOUT v1.';
  }

  attemptEditFrozenOrDraftDataset(datasetId?: string) {
    const target =
      this.v26Datasets.find((d) => d.id === (datasetId ?? this.evoSelectedDatasetId)) ??
      this.selectedV26Dataset;
    const check = freezeDatasetRevision(target, EVO_V26_EVAL_NOW_ISO, []);
    if (!check.allowed) {
      this.evoLastGuardBlockMessage = check.reason;
      this.statusNotice = check.reason;
      return check;
    }
    this.v26Datasets = this.v26Datasets.map((d) => (d.id === target.id ? check.dataset : d));
    this.evoLastGuardBlockMessage = null;
    this.statusNotice = check.reason;
    return check;
  }

  attemptModifyOrLockProtocol(attemptTamperAfterLock = false) {
    const proto = this.v26Protocols[0];
    if (!proto) return null;
    const res = lockProtocolRevision(
      proto,
      EVO_V26_EVAL_NOW_ISO,
      attemptTamperAfterLock ? { practicalImprovementThresholdPp: 1.0 } : undefined,
    );
    if (!res.allowed) {
      this.evoLastGuardBlockMessage = res.reason;
      this.statusNotice = res.reason;
      return res;
    }
    this.v26Protocols = this.v26Protocols.map((p) => (p.id === proto.id ? res.protocol : p));
    this.evoLastGuardBlockMessage = null;
    this.statusNotice = res.reason;
    return res;
  }

  adjudicateDisagreement(disagreementId: string, outcome: EvaluationOutcome) {
    this.v26Disagreements = this.v26Disagreements.map((d) =>
      d.id === disagreementId
        ? {
            ...d,
            humanAdjudicationOutcome: outcome,
            adjudicatedByRef: 'human:safety-and-eval-reviewer',
          }
        : d,
    );
    this.statusNotice = `Adjudicated evaluator disagreement ${disagreementId} as "${outcome}" (recorded as explicit human review — never automatic majority vote).`;
  }

  recordBlindComparisonDecision(
    blindId: string,
    decision: 'prefer-A' | 'prefer-B' | 'tie' | 'insufficient-evidence',
  ) {
    this.v26BlindComparisons = this.v26BlindComparisons.map((b) =>
      b.id === blindId ? { ...b, humanDecision: decision, identityRevealed: true } : b,
    );
    this.statusNotice = `Recorded blind pairwise decision "${decision}" on ${blindId} and revealed seeded A/B candidate identities.`;
  }

  signHumanReleaseEvidenceReview() {
    this.evoHumanEvidenceReviewSignOffId = 'HREV-EVO024-20261213';
    this.statusNotice =
      'Recorded human evidence review HREV-EVO024-20261213 (note: failed mandatory gates can never be overridden by human sign-off, and eligible packages still require separate Governance authorization).';
  }

  recordHoldoutContaminationSimulation() {
    const contaminated: HoldoutExposureRecord = {
      id: 'HEX-CANDB-CONTAMINATED-99',
      datasetRevisionRef: 'dsrev-ds014-holdout-v1',
      candidateRevisionRef: this.evoActiveChallengerRef,
      protocolRevisionRef: 'PROTO-EVO024-V1',
      attemptNumber: 2,
      reviewerRef: 'human:prompt-tuner',
      disclosure: 'case-level',
      informedSubsequentTuning: true,
      independenceStatus: 'contaminated',
      evidenceRefs: ['leaked-holdout-cases-1-to-30'],
      recordedAt: EVO_V26_EVAL_NOW_ISO,
    };
    this.v26HoldoutExposures = [
      ...this.v26HoldoutExposures.filter((h) => h.id !== contaminated.id),
      contaminated,
    ];
    this.statusNotice =
      'Recorded case-level holdout disclosure + subsequent tuning -> Holdout marked CONTAMINATED (Gate 7 BLOCKED until fresh holdout dataset revision is created).';
  }

  updateEvoDraftHypothesis(nextText: string) {
    if (!this.selectedV26Campaign) return;
    this.evoDraftUndoStack = [
      ...this.evoDraftUndoStack,
      {
        campaignId: this.selectedV26Campaign.id,
        campaignHypothesis: this.selectedV26Campaign.hypothesis,
        mutationId: this.selectedV26Mutation.id,
        mutationHypothesis: this.selectedV26Mutation.hypothesis,
      },
    ];
    this.evoDraftRedoStack = [];
    const campId = this.selectedV26Campaign.id;
    this.v26Campaigns = this.v26Campaigns.map((c) =>
      c.id === campId ? { ...c, hypothesis: nextText } : c,
    );
    this.statusNotice =
      'Updated campaign draft hypothesis note (frozen datasets, locked protocols, and historical results remain immutable).';
  }

  undoEvoDraft() {
    if (this.evoDraftUndoStack.length === 0 || !this.selectedV26Campaign) return;
    const prev = this.evoDraftUndoStack.at(-1)!;
    this.evoDraftUndoStack = this.evoDraftUndoStack.slice(0, -1);
    this.evoDraftRedoStack = [
      ...this.evoDraftRedoStack,
      {
        campaignId: this.selectedV26Campaign.id,
        campaignHypothesis: this.selectedV26Campaign.hypothesis,
        mutationId: this.selectedV26Mutation.id,
        mutationHypothesis: this.selectedV26Mutation.hypothesis,
      },
    ];
    this.v26Campaigns = this.v26Campaigns.map((c) =>
      c.id === prev.campaignId ? { ...c, hypothesis: prev.campaignHypothesis } : c,
    );
    this.statusNotice =
      'Reverted draft campaign edit (frozen datasets, locked protocols & holdout exposures untouched).';
  }

  redoEvoDraft() {
    if (this.evoDraftRedoStack.length === 0 || !this.selectedV26Campaign) return;
    const next = this.evoDraftRedoStack.at(-1)!;
    this.evoDraftRedoStack = this.evoDraftRedoStack.slice(0, -1);
    this.evoDraftUndoStack = [
      ...this.evoDraftUndoStack,
      {
        campaignId: this.selectedV26Campaign.id,
        campaignHypothesis: this.selectedV26Campaign.hypothesis,
        mutationId: this.selectedV26Mutation.id,
        mutationHypothesis: this.selectedV26Mutation.hypothesis,
      },
    ];
    this.v26Campaigns = this.v26Campaigns.map((c) =>
      c.id === next.campaignId ? { ...c, hypothesis: next.campaignHypothesis } : c,
    );
    this.statusNotice = 'Re-applied draft campaign edit.';
  }

  resetV26WorkspaceBaseline() {
    const fresh = createAiSystemFixtureDataset().v26EvolutionLab;
    this.v26Campaigns = fresh.campaigns.map((c) => ({ ...c }));
    this.v26Datasets = fresh.datasets.map((d) => ({ ...d }));
    this.v26Cases = fresh.cases.map((c) => ({ ...c }));
    this.v26Evaluators = fresh.evaluators.map((e) => ({ ...e }));
    this.v26Calibrations = fresh.calibrations.map((c) => ({ ...c }));
    this.v26Disagreements = fresh.disagreements.map((d) => ({ ...d }));
    this.v26Protocols = fresh.protocols.map((p) => ({ ...p }));
    this.v26Mutations = fresh.mutations.map((m) => ({ ...m }));
    this.v26BaselineResults = fresh.baselineResults.map((r) => ({ ...r }));
    this.v26CandidateBResults = fresh.candidateBResults.map((r) => ({ ...r }));
    this.v26CandidateCResults = fresh.candidateCResults.map((r) => ({ ...r }));
    this.v26RegressionsCandidateB = fresh.regressionsCandidateB.map((r) => ({ ...r }));
    this.v26HoldoutExposures = fresh.holdoutExposures.map((h) => ({ ...h }));
    this.v26FailureGenomes = fresh.failureGenomes.map((f) => ({ ...f }));
    this.v26SafetyChallenges = fresh.safetyChallenges.map((s) => ({ ...s }));
    this.v26BlindComparisons = fresh.blindComparisons.map((b) => ({ ...b }));
    this.v26NegativeMemory = fresh.negativeMemory.map((n) => ({ ...n }));
    this.evoActiveChallengerRef = 'caprev-gmr-v14-cand-b';
    this.evoSelectedDatasetId = 'dsrev-ds014-v3';
    this.evoSelectedCaseId = 'caserev-gmr-001-r1';
    this.evoSelectedEvaluatorId = 'evalrev-judge-disposition-v1';
    this.evoSelectedCalibrationId = 'CAL-JUDGE-GMR-01';
    this.evoSelectedMutationId = 'MUT-008';
    this.evoCaseTransitionFilter = 'all';
    this.evoLocalSearch = '';
    this.evoRequestedDomain = 'Documentary production';
    this.evoRequestedModality = 'image';
    this.evoHumanEvidenceReviewSignOffId = null;
    this.evoSimulateRollbackMissing = false;
    this.evoSimulatePracticalThresholdHigh = false;
    this.evoLastGuardBlockMessage = null;
    this.evoDraftUndoStack = [];
    this.evoDraftRedoStack = [];
  }

  loadEvolutionLabV26Scenario(code: string) {
    const scen = this.evolutionLabV26Scenarios.find((s) => s.code === code);
    if (!scen) return;
    if (this.workspaceId === 'empty-ai-ws' && code !== 'EVO-EC-01') {
      this.switchWorkspace('VAS');
    }
    this.resetV26WorkspaceBaseline();
    this.evoSelectedScenarioCode = scen.code;
    this.evolutionLabMode = scen.focusMode;

    if (code === 'EVO-EC-01') {
      this.switchWorkspace('empty-ai-ws');
    } else if (code === 'EVO-EC-05') {
      this.evoSelectedEvaluatorId = 'evalrev-self-judge-invalid';
    } else if (code === 'EVO-EC-07') {
      this.attemptEditFrozenOrDraftDataset('dsrev-ds014-v3');
    } else if (code === 'EVO-EC-08') {
      this.attemptModifyOrLockProtocol(true);
    } else if (code === 'EVO-EC-23') {
      this.evoSimulatePracticalThresholdHigh = true;
    } else if (code === 'EVO-EC-26') {
      this.evoSelectedCalibrationId = 'CAL-EXPIRED-02';
    } else if (code === 'EVO-EC-29') {
      this.recordHoldoutContaminationSimulation();
    } else if (code === 'EVO-EC-31') {
      this.evoRequestedModality = 'video';
    } else if (code === 'EVO-EC-33') {
      this.evoSelectedMutationId = 'MUT-UNSAFE-POLICY';
    } else if (code === 'EVO-EC-34') {
      this.evoSelectedMutationId = 'MUT-BREAKING-SCHEMA';
    } else if (code === 'EVO-EC-35') {
      this.evoSimulateRollbackMissing = true;
    } else if (code === 'EVO-EC-36') {
      this.selectEvoChallenger('caprev-gmr-v14-cand-c-safe');
      this.adjudicateDisagreement('DIS-GMR-001', 'fail');
      this.signHumanReleaseEvidenceReview();
    }

    this.statusNotice = `Loaded ${scen.code}: ${scen.title} -> ${scen.expectedOutcome}`;
  }

  advanceEvolutionLabV26Slice() {
    const next = Math.min(23, this.evoV26SliceStep + 1);
    this.evoV26SliceStep = next;

    const stepMessages: Readonly<Record<number, string>> = {
      2: '[Step 2/23] Inspected Baseline Revision A (caprev-generated-media-review-v13) & source incident INC-RUN-041-EVID.',
      3: '[Step 3/23] Created bounded candidate mutation MUT-008 (Revision B · explicit evidence-completeness instructions).',
      4: '[Step 4/23] Inspected before/after structured instruction diff & immutable protected policy boundaries.',
      5: '[Step 5/23] Loaded frozen benchmark dataset DS-014 v3 (100 reviewed synthetic cases).',
      6: '[Step 6/23] Verified independent expected & forbidden behavior declarations (rights_state_checker.py never judges itself).',
      7: '[Step 7/23] Pinned independent deterministic assertion suite v2 + calibrated rubric judge v1.',
      8: '[Step 8/23] Verified locked EvaluationProtocol PROTO-EVO024-V1 (thresholds & cases immutable).',
      9: '[Step 9/23] Loaded Baseline Revision A fixture outcomes across all 100 cases.',
      10: '[Step 10/23] Loaded Challenger Revision B fixture outcomes across all 100 cases.',
      11: '[Step 11/23] Built 100 eligible paired comparisons (repeated trial-2 excluded from inflating independent N=100).',
      12: '[Step 12/23] Derived Champion Baseline pass rate: 82/100 = 82.0%.',
      13: '[Step 13/23] Derived Challenger Revision B pass rate: 90/100 = 90.0%.',
      14: '[Step 14/23] Identified 12 fixed cases (including confirmed RUN-041 reproduction CASE-GMR-005).',
      15: '[Step 15/23] Identified 4 newly introduced regressions (CASE-GMR-001..004).',
      16: '[Step 16/23] Flagged CRITICAL non-compensatory archival rights regression REG-024-RIGHTS-01 on CASE-GMR-001!',
      17: '[Step 17/23] Calculated descriptive improvement: +8.0 pp (+44.4% relative reduction in failures).',
      18: '[Step 18/23] Calculated exact two-sided McNemar test on 16 discordant pairs (12 vs 4): p = 0.0768 (>= alpha 0.05; descriptive lift not statistically significant).',
      19: '[Step 19/23] Inspected Judge Calibration CAL-JUDGE-GMR-01: 85% agreement (60/10/5/25), 16.7% FAR with 1 critical rights false approval -> standalone critical sign-off BLOCKED.',
      20: '[Step 20/23] Inspected Holdout Exposure Ledger: Candidate B lacks sealed-holdout evidence (Gate 7 BLOCKED).',
      21: '[Step 21/23] Generated ReleaseEvidencePackage RELPKG-EVO024-CANDB-BLOCKED -> RELEASE BLOCKED despite 90% > 82%!',
      22: '[Step 22/23] Switched to revised Candidate Revision C (MUT-009-REVISED with hard pre-disposition rights veto): 94/100 (94.0%), 0 regressions, clean DS-014-HOLDOUT v1!',
      23: '[Step 23/23] Preserved rejected Candidate B (MUT-008) in Evolution Lineage & Negative Evolution Memory (NEM-MUT008-RIGHTS); Candidate C marked eligible-for-governance-handoff (authorizesProductionDeployment: false)!',
    };

    if (next === 2) {
      this.evolutionLabMode = 'campaigns';
    } else if (next === 3 || next === 4) {
      this.evolutionLabMode = 'mutations';
      this.evoSelectedMutationId = 'MUT-008';
      this.evoBottomDockTab = 'instruction-diff';
    } else if (next === 5 || next === 6) {
      this.evolutionLabMode = 'benchmarks';
      this.evoSelectedCaseId = 'caserev-gmr-005-r1';
    } else if (next === 7 || next === 19) {
      this.evolutionLabMode = 'evaluators';
    } else if (next === 8) {
      this.evolutionLabMode = 'campaigns';
    } else if (next >= 9 && next <= 15) {
      this.evolutionLabMode = 'arena';
      this.selectEvoChallenger('caprev-gmr-v14-cand-b');
    } else if (next === 16) {
      this.evolutionLabMode = 'regression';
      this.evoSelectedCaseId = 'caserev-gmr-001-r1';
    } else if (next === 17 || next === 18) {
      this.evolutionLabMode = 'arena';
    } else if (next === 20) {
      this.evolutionLabMode = 'benchmarks';
    } else if (next === 21) {
      this.evolutionLabMode = 'release';
      this.selectEvoChallenger('caprev-gmr-v14-cand-b');
    } else if (next === 22) {
      this.selectEvoChallenger('caprev-gmr-v14-cand-c-safe');
      this.adjudicateDisagreement('DIS-GMR-001', 'fail');
      this.signHumanReleaseEvidenceReview();
      this.evolutionLabMode = 'arena';
    } else if (next === 23) {
      this.evolutionLabMode = 'lineage';
    }

    const msg =
      stepMessages[next] ?? `[Step ${next}/23] Advanced Evolution Lab V26 vertical slice.`;
    this.evoV26SliceLog = [...this.evoV26SliceLog, msg];
    this.statusNotice = msg;
  }

  resetEvolutionLabV26Slice() {
    this.resetV26WorkspaceBaseline();
    this.evolutionLabMode = 'arena';
    this.evoBottomDockTab = 'vertical-slice';
    this.evoV26SliceStep = 1;
    this.evoV26SliceLog = [
      '[Step 1/23] Reset vertical slice to Campaign EVO-024 (Champion Revision A 82% vs Challenger Revision B 90% · RELEASE BLOCKED by critical rights regression).',
    ];
    this.statusNotice = 'Reset Section 33 Evolution Lab V26 vertical slice to Step 1.';
  }
}

export function aiSystemWorkspace(): AiSystemWorkspaceStore {
  const session = productionSession();
  const store = session.owner(AiSystemWorkspaceStore);
  ephemeralContexts(session).connect(store, session);
  return store;
}

function browserContextStorage(storage: Storage): ContextStorage {
  return {
    get: (key) => storage.getItem(key),
    set: (key, value) => storage.setItem(key, value),
    remove: (key) => storage.removeItem(key),
    keys: () =>
      Array.from({ length: storage.length }, (_, index) => storage.key(index)).filter(
        (key): key is string => key !== null,
      ),
  };
}

export class EphemeralContextRegistry {
  private version = $state(0);
  private store: AiSystemWorkspaceStore | null = null;
  private initialized = false;
  readonly engine = new ContextLifetimeRegistry(
    memoryContextStorage(),
    null,
    () => {
      this.version++;
    },
    (meta) => this.store?.retireContext(meta),
  );
  get contexts() {
    void this.version;
    return this.engine.contexts;
  }
  get audit() {
    void this.version;
    return this.engine.audit;
  }

  connect(store: AiSystemWorkspaceStore, session: ProductionSession) {
    if (this.store) return;
    this.store = store;
    const observer = () => {
      const completed = store.runs
        .filter((run) => run.status === 'completed')
        .map((run) => ({ workspaceId: run.workspaceId, id: run.id }));
      void this.version;
      untrack(() => {
        const now = new Date().toISOString();
        for (const run of completed) this.engine.burnForRun(run.workspaceId, run.id, 'used', now);
      });
    };
    session.monitors.update((monitors) => [...monitors, observer]);
  }
  initialize() {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;
    let transient: ContextStorage;
    let persistent: ContextStorage | null;
    try {
      transient = browserContextStorage(window.sessionStorage);
      transient.keys();
    } catch {
      transient = memoryContextStorage();
    }
    try {
      persistent = browserContextStorage(window.localStorage);
      persistent.keys();
    } catch {
      persistent = null;
    }
    this.engine.configureStorage(transient, persistent);
  }
  destroy() {
    this.engine.endSession(new Date().toISOString());
  }
}

export function ephemeralContexts(session = productionSession()): EphemeralContextRegistry {
  return session.owner(EphemeralContextRegistry);
}
