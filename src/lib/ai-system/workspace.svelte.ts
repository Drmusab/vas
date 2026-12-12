// Reactive Svelte 5 Control-Plane State & Vertical Slice Simulator for VAS — AI System V20.
// Uses $state and $derived discipline; never erases approved revisions or governance events on Undo/Redo.

import { registrySnapshot } from './registry.generated.ts';
import { productionSession } from '../integration/session';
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
} from './engines.ts';
import {
  AGENTS_V21_SCENARIOS_A_TO_U,
  AI_SYSTEM_WORKSPACES,
  createAiSystemFixtureDataset,
  FIXTURE_SCENARIOS_A_TO_V,
  type AgentsV21ScenarioCode,
} from './fixtures.ts';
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
  workspaceId = $state<string>('VAS');
  scopeMode = $state<ControlPlaneScopeMode>('workspace-operational');
  reportingPeriod = $state<'7d' | '28d' | '90d'>('28d');
  searchQuery = $state<string>('');
  focusMode = $state<boolean>(false);
  inspectorOpen = $state<boolean>(true);
  statusNotice = $state<string | null>(null);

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
  agentsBottomDockTab = $state<'vertical-slice' | 'revisions' | 'readiness' | 'migration' | 'manifest'>('vertical-slice');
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

  selectedCapabilityId = $state<string>('image-generation-production-brief-skill');
  capabilityKindFilter = $state<'all' | 'skill' | 'tool'>('all');
  capabilityLifecycleFilter = $state<SkillLifecycleState | 'all'>('all');
  capabilityStageFilter = $state<string>('all');
  capabilityPage = $state<number>(1);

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

  activeWorkspaceMeta = $derived(
    AI_SYSTEM_WORKSPACES.find((w) => w.id === this.workspaceId) ?? AI_SYSTEM_WORKSPACES[0],
  );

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
      taskRef: { entityId: 'TASK-SC03-MEDIA-REVIEW', revisionId: 'r1' },
      agentRef: { entityId: 'AGT-014', revisionId: 'agt-014-rev-v12' },
      candidateItems: this.isEmptyOperationalView
        ? []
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
        this.agentRevisions.find((r) => r.id === (agent.defaultReleasedRevisionId ?? agent.activeRevisionId)) ??
        this.agentRevisions.find((r) => r.agentId === agent.id);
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
    this.agents.find((a) => a.id === this.overlapPartnerAgentId && a.id !== this.selectedAgent.id) ??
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
      const targetAgent = this.agents.find((a) => a.id === proposal.proposedAgentRevisionRef.entityId);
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

      if (agent.currentDraftRevisionId || agentRevs.some((r) => resolveAgentRevisionState(r) === 'draft')) {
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
    this.capabilityRevisions.find((r) => r.capabilityId === this.selectedCapabilityId) ??
      this.capabilityRevisions[0],
  );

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

  switchWorkspace(nextWorkspaceId: string) {
    if (!AI_SYSTEM_WORKSPACES.some((w) => w.id === nextWorkspaceId)) return;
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
    this.statusNotice = `Switched control-plane workspace context to "${nextWorkspaceId}".`;
  }

  setScopeMode(mode: ControlPlaneScopeMode) {
    this.lastReplaySummary = null;
    this.selectedGrantTestResult = null;
    this.scopeMode = mode;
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
    this.agentCapabilityBindings = [
      ...branched.draftBindings,
      ...this.agentCapabilityBindings,
    ];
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
    this.creationDraftCapabilityIds = [
      'generated-media-review-skill',
      'tool-brief-schema-check',
    ];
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
      toolRefs: newBindings
        .filter((b) => b.capabilityKind === 'tool')
        .map((b) => b.capabilityRef),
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
      a.id === agentId ? { ...a, availability: 'deprecated', updatedAt: '2026-12-05T11:35:00Z' } : a,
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
      this.agentCapabilityBindings = [
        ...branched.draftBindings,
        ...this.agentCapabilityBindings,
      ];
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
        (b) =>
          b.agentRevisionId === draftId && b.capabilityRef.revisionId === 'caprev-missing-v99',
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

      this.evaluationRuns = [
        ...this.evaluationRuns.filter((e) => e.id !== evalRun.id),
        evalRun,
      ];
      this.releaseCandidates = [
        ...this.releaseCandidates.filter((c) => c.id !== rc.id),
        rc,
      ];
      this.agentRevisions = this.agentRevisions.map((r) =>
        r.id === draftId ? { ...r, releaseStatus: 'under-review', revisionState: 'under-review' } : r,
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
    const req = this.scopedApprovals.find((r) => r.id === requestId);
    if (!req || req.status !== 'pending') return;
    const snap = this.operationSnapshots.find((s) => s.id === req.operationSnapshotId);
    if (!snap) return;

    // Revision guard before approving (Fixture J check)
    if (snap.runId === this.sceneRunId && !this.permits(snap))
      return this.stopScene('stale-approval', 'The authorized scope changed.');
    if (
      !(Date.parse(req.expiresAt) > Date.parse(this.now())) ||
      computeOperationFingerprint(snap) !== snap.operationFingerprint ||
      (snap.targetResourceRef.entityId === 'SC-03' && snap.targetResourceRef.revisionId !== 'r7')
    ) {
      this.approvalRequests = this.approvalRequests.map((r) =>
        r.id === requestId ? { ...r, status: 'invalidated' } : r,
      );
      this.statusNotice = `Approval ${requestId} invalidated: target scene revision is stale.`;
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
    const grant = this.executionGrants.find((g) => g.id === grantId);
    const snap = grant
      ? this.operationSnapshots.find((s) => s.id === grant.operationSnapshotId)
      : undefined;
    if (!grant || !snap) return;

    const check = validateExecutionGrant(grant, snap, {
      runId: snap.runId,
      workspaceId: snap.workspaceId,
      targetResourceRef: snap.targetResourceRef,
      validatedParameters: snap.validatedParameters,
      providerRouteId: snap.providerRouteId,
      externalDestinationRefs: snap.externalDestinationRefs,
      requestedCostMicrosUsd: snap.maxEstimatedCostMicrosUsd,
      currentResourceRevisionId: snap.targetResourceRef.revisionId,
      currentPolicyRevisionId: snap.policyRef.revisionId,
      permissionEffect: 'require-approval',
      availableBudgetMicrosUsd: this.activeBudgetSummary?.availableMicrosUsd ?? 0,
      currentTimeIso: '2026-12-04T10:30:00Z',
    });

    this.selectedGrantTestResult = `${check.valid ? 'VALID' : 'REJECTED'}: ${check.reasons.join(' ')}`;
  }

  testGrantParameterTamper(grantId: string) {
    const grant = this.executionGrants.find((g) => g.id === grantId);
    const snap = grant
      ? this.operationSnapshots.find((s) => s.id === grant.operationSnapshotId)
      : undefined;
    if (!grant || !snap) return;

    const check = validateExecutionGrant(grant, snap, {
      runId: snap.runId,
      workspaceId: snap.workspaceId,
      targetResourceRef: snap.targetResourceRef,
      validatedParameters: { tamperedField: 'unauthorized-override' },
      providerRouteId: snap.providerRouteId,
      externalDestinationRefs: ['prv-unapproved-external'],
      requestedCostMicrosUsd: snap.maxEstimatedCostMicrosUsd,
      currentResourceRevisionId: snap.targetResourceRef.revisionId,
      currentPolicyRevisionId: snap.policyRef.revisionId,
      permissionEffect: 'require-approval',
      availableBudgetMicrosUsd: this.activeBudgetSummary?.availableMicrosUsd ?? 0,
      currentTimeIso: '2026-12-04T10:30:00Z',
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
}

export function aiSystemWorkspace(): AiSystemWorkspaceStore {
  return productionSession().owner(AiSystemWorkspaceStore);
}
