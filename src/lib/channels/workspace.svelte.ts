// Canonical Svelte 5 Reactive Workspace Controller for VAS — Channels V27.
// Single logical source of truth across all 7 Channels views.
// Undo/Redo is strictly bounded to uncommitted drafts and never rewrites frozen release revisions,
// historical authorization bindings, publication receipts, recorded attempts, or canonical source revisions.

import { productionSession, type ProductionSession } from '../integration/session';
import {
  ALL_CHANNEL_OPERATIONS,
  type AudienceInteractionRef,
  type ChannelAccount,
  type ChannelDestination,
  type ChannelOperation,
  type ChannelsFixtureDataset,
  type CompetitorObservation,
  type CrossModuleHandoffPreview,
  type DistributionPlan,
  type DistributionVariantBinding,
  type ManualDeliveryPackage,
  type PublicationReceipt,
  type PublicationRecord,
  type ReconciliationProposal,
  type ReleaseAuthorizationBinding,
  type ReleaseGateEvaluation,
  type ReleasePackage,
  type ReleaseReadinessStages,
  type RemotePublicationDriftRecord,
  type TopologyAtlasMode,
  type V28CapabilitySnapshot,
  type V28ChannelDestination,
  type VariantMetadataSnapshot,
  type WorkspaceChannelBinding,
  type ConnectedChannelsWorkbenchMode,
  type ConnectionImpactReport,
  type ConnectionRecoveryProposal,
  type ConnectionWizardDraftState,
  type DisconnectOrRevokePreview,
  type BindingAssignmentState,
  type BindingReviewState,
  type CommunicationPurpose,
  type DestinationBinding,
  type DistributionBottomDockTab,
  type DistributionDependency,
  type DistributionEligibility,
  type DistributionScenario,
  type DistributionWave,
  type DistributionWorkbenchMode,
  type IntendedDeliveryMode,
  type JourneyEdge,
  type PreparationRequestProposal,
  type PreparationState,
  type V29DistributionPlan,
  type ValidationOutcome,
} from './domain.ts';
import {
  assessDispatchEligibility,
  assessMetricComparability,
  branchReleaseWithCalendarEvent,
  buildConnectionRecoveryProposal,
  buildCrossModuleHandoff,
  buildDisconnectPreview,
  buildReconciliationProposal,
  buildRevocationPreview,
  calculateConnectionImpact,
  calculateDistributionCoverage,
  calculateNativeEngagementRate,
  calculateReleaseBlastRadius,
  calculateReleaseFingerprint,
  calculateSharedGrantBlastRadius,
  comparePermissionScopes,
  compareRemotePublicationSnapshots,
  createReleaseRevision,
  deriveAccountTopology,
  deriveAttentionQueue,
  deriveChannelOperationalStatus,
  deriveConnectionHealth,
  deriveDataCollectionAvailability,
  deriveDistributionGenome,
  deriveEligibleConnectionRoutes,
  derivePartialReleaseOutcome,
  derivePublicationVerification,
  deriveQueueOperationalStatus,
  deriveReleaseReadinessStages,
  deriveVisibleDestinations,
  detectCapabilityDrift,
  detectDuplicateDestination,
  detectReleaseCollisions,
  detectV28CapabilityDrift,
  evaluateReleaseGates,
  evaluateRetryEligibility,
  inspectMessageIntegrityEvidence,
  invalidateAuthorizationsForSchedulingChange,
  linkReleaseCalendarEvent,
  normalizeCapabilityEvidence,
  resolveAssistedEligibility,
  resolveDirectEligibility,
  resolveEffectiveCapability,
  resolveEffectivePermission,
  resolveManualEligibility,
  routeAudienceCategoryToDestination,
  runConnectionTestLab,
  validateAdapterMigration,
  validateCalendarEventTemporalIntegrity,
  validateCommunityHandoff,
  validateCompetitorObservation,
  validatePublicationTransition,
  validateScopeTransition,
  applyDistributionPlaybook,
  buildDistributionIntent,
  buildNarrativeDistributionAtlas,
  calculateDistributionImpact,
  calculateMarginalContribution,
  calculateNarrativeCoverage,
  compareDistributionScenarios,
  comparePlanRevisions,
  computeDistributionIntentId,
  createDistributionPlanDraft,
  deriveDistributionDebt,
  deriveIntentLifecycle,
  derivePortfolioSummary,
  detectDependencyCycles,
  detectDuplicateHandoff,
  detectMissingCaveatReviews,
  detectStaleVariantReferences,
  detectVariantRedundancy,
  evaluateScenarioFeasibility,
  previewBatchAssignment,
  resolveBindingEligibility,
  resolveChannelSubstitutions,
  resolveContentFamily,
  resolveContentValidity,
  resolvePrerequisiteState,
  validateDistributionIntent,
  validateV29DistributionPlan,
  validateJourneyEdge,
} from './engine.ts';
import { createChannelsFixtureDataset } from './fixtures.ts';
import {
  extractScopedReleaseEvidence,
  invalidateScopedChannelReleasesOnDrift,
  stageStudioDeliverableIntoChannelsDataset,
  type ScopedReleaseEvidenceRef,
  type StudioDeliverableRef,
} from './scoped-bridge.ts';

interface EditableDraftSnapshot {
  readonly metadataSnapshots: readonly VariantMetadataSnapshot[];
  readonly audienceInteractions: readonly AudienceInteractionRef[];
  readonly reconciliationProposals: readonly ReconciliationProposal[];
  readonly variantBindings: readonly DistributionVariantBinding[];
  readonly v28WorkspaceBindings: readonly WorkspaceChannelBinding[];
  readonly v28RecoveryProposals: readonly ConnectionRecoveryProposal[];
  readonly v29Plans: readonly V29DistributionPlan[];
  readonly v29Bindings: readonly DestinationBinding[];
  readonly v29Waves: readonly DistributionWave[];
  readonly v29Dependencies: readonly DistributionDependency[];
  readonly v29JourneyEdges: readonly JourneyEdge[];
  readonly v29Scenarios: readonly DistributionScenario[];
  readonly v29PreparationProposals: readonly PreparationRequestProposal[];
}

function createInitialWizardDraft(workspaceId: string): ConnectionWizardDraftState {
  return {
    step: 1,
    platformRef: 'youtube',
    expectedDestinationType: 'Brand Video Channel',
    requestedOperations: ['publish', 'read-analytics', 'read-publication-status'],
    includeManualPackagePrep: true,
    method: 'native-oauth',
    simulatedAuthOutcome: 'granted',
    discoveredCandidates: [],
    selectedCandidateId: 'DISC-YT-NEW-LAB',
    manualCustomName: 'Kick — AI Systems Clip Feed',
    manualCustomHandle: '@aisystemsclips',
    targetWorkspaceId: workspaceId,
    sharingPolicy: 'exclusive',
    accessLevel: 'full-allowed-ops',
    reconnectingExistingDestinationId: null,
  };
}

function clonePlain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function cloneDrafts(snap: EditableDraftSnapshot): EditableDraftSnapshot {
  return clonePlain(snap);
}

export class ChannelsWorkspaceController {
  operations = $state<Record<string, import('./operations/domain').Desk>>({});
  competition = $state<Record<string, import('./competitors/domain').Desk>>({});
  community = $state<import('./audience/domain').Community | null>(null);
  publishingItems = $state<import('./publishing/repository').Release[]>([]);
  dataset = $state<ChannelsFixtureDataset>(createChannelsFixtureDataset());

  scopedSession = $state<boolean>(false);
  scopedProjectId = $state<string | null>(null);
  scopedProjectTitle = $state<string | null>(null);
  readOnly = $state<boolean>(false);

  activeWorkspaceId = $state<string>('ws-ai-learning-demo');
  selectedChannelId = $state<string>('CHN-YT-MAIN');
  selectedOperation = $state<ChannelOperation>('publish');
  selectedPlanId = $state<string>('DPLAN-ST024-01');
  selectedVariantId = $state<string>('VAR-ST024-YT');
  selectedReleaseRevisionId = $state<string>('REL-ST024-YT-r1');
  selectedIncidentId = $state<string>('INC-FB-UNKNOWN-01');
  selectedInteractionId = $state<string>('CMT-ST021-01');
  selectedCompetitorId = $state<string>('COMP-FRAMETHEORY');
  selectedPresetId = $state<string>('PRESET-ST024-SLICE');

  searchQuery = $state<string>('');
  platformFilter = $state<string>('all');
  deliveryModeFilter = $state<string>('all');
  inspectorOpen = $state<boolean>(true);
  focusMode = $state<boolean>(false);
  statusBanner = $state<{ tone: 'info' | 'warn' | 'block' | 'ok'; message: string } | null>(null);

  // Connected Channels V28 Workbench State
  v28Mode = $state<ConnectedChannelsWorkbenchMode>('topology');
  v28LifecycleFilter = $state<string>('all');
  v28IdentityFilter = $state<string>('all');
  v28FreshnessFilter = $state<string>('all');
  v28ShowUnassigned = $state<boolean>(false);
  v28GroupByAccount = $state<boolean>(false);
  v28LeftDrawerOpen = $state<boolean>(false);
  v28TopologyMode = $state<TopologyAtlasMode>('identity');
  v28TopologyEdgeFilter = $state<string>('all');
  v28TopologyZoom = $state<number>(100);
  v28SelectedTopologyNodeId = $state<string>('node-dest-CHN-YT-MAIN');
  v28SelectedConnectionRouteId = $state<string>('');
  v28ActiveImpactReport = $state<ConnectionImpactReport | null>(null);
  v28ActiveDisconnectPreview = $state<DisconnectOrRevokePreview | null>(null);
  v28WizardDraft = $state<ConnectionWizardDraftState>(
    createInitialWizardDraft('ws-ai-learning-demo'),
  );
  v28SavedIncompleteWizardDraft = $state<ConnectionWizardDraftState | null>(null);

  // Distribution V29 Workbench State
  v29Mode = $state<DistributionWorkbenchMode>('atlas');
  v29BottomDockTab = $state<DistributionBottomDockTab>('integrity');
  v29SelectedPlanRevisionId = $state<string>('DST-024@v2');
  v29SelectedBindingRevisionId = $state<string>('DB-001@r2');
  v29SelectedScenarioId = $state<string>('SCEN-024-BALANCED');
  v29AtlasPurposeFilter = $state<CommunicationPurpose | 'all'>('all');
  v29AtlasDestinationFilter = $state<string>('all');
  v29AtlasLocaleFilter = $state<string>('all');
  v29AtlasWaveFilter = $state<string>('all');
  v29AtlasZoom = $state<number>(100);
  v29CoverageScope = $state<'master-story' | 'supporting-variants' | 'entire-plan'>('entire-plan');
  v29CoverageBasis = $state<'planned' | 'available' | 'reviewed-eligible'>('reviewed-eligible');
  v29LeftDrawerOpen = $state<boolean>(false);
  v29BatchSelectedVariantRevs = $state<string[]>(['SC-024-A@r2']);
  v29BatchSelectedSlotIds = $state<string[]>(['CHN-YT-SHORTS::FMT-YT-SHORT']);
  v29ScenarioAdoptionPreviewDiff = $state<ReturnType<typeof comparePlanRevisions> | null>(null);

  // Bounded Draft Undo/Redo stacks (Section 27.1)
  undoStack = $state<EditableDraftSnapshot[]>([]);
  redoStack = $state<EditableDraftSnapshot[]>([]);

  // -------------------------------------------------------------------------
  // Workspace-Scoped Entities (Strict Isolation — Section 8.2)
  // -------------------------------------------------------------------------

  activeWorkspace = $derived(
    this.dataset.workspaces.find((w) => w.id === this.activeWorkspaceId) ??
      this.dataset.workspaces[0],
  );

  workspaceAccounts = $derived(
    this.dataset.accounts.filter((a) => a.workspaceAccessRefs.includes(this.activeWorkspaceId)),
  );

  workspaceDestinations = $derived(
    this.dataset.destinations.filter((d) => d.workspaceAccessRefs.includes(this.activeWorkspaceId)),
  );

  filteredDestinations = $derived(
    this.workspaceDestinations.filter((d) => {
      const q = this.searchQuery.trim().toLowerCase();
      const matchesPlatform =
        this.platformFilter === 'all' || d.platformRef === this.platformFilter;
      const matchesSearch =
        !q ||
        d.displayName.toLowerCase().includes(q) ||
        d.handleLabel.toLowerCase().includes(q) ||
        d.platformRef.toLowerCase().includes(q);
      return matchesPlatform && matchesSearch;
    }),
  );

  workspaceStories = $derived(
    this.dataset.stories.filter((s) => s.workspaceId === this.activeWorkspaceId),
  );

  workspacePlans = $derived(
    this.dataset.distributionPlans.filter((p) => p.workspaceId === this.activeWorkspaceId),
  );

  selectedPlan = $derived<DistributionPlan | undefined>(
    this.workspacePlans.find((p) => p.id === this.selectedPlanId) ?? this.workspacePlans[0],
  );

  selectedStory = $derived(
    this.workspaceStories.find((s) => s.id === this.selectedPlan?.sourceStoryRef) ??
      this.workspaceStories[0],
  );

  workspaceVariants = $derived(
    this.dataset.variantBindings.filter((v) =>
      this.workspacePlans.some((p) => p.id === v.distributionPlanRef),
    ),
  );

  planVariants = $derived(
    this.selectedPlan
      ? this.workspaceVariants.filter((v) => v.distributionPlanRef === this.selectedPlan!.id)
      : [],
  );

  workspaceReleases = $derived(
    this.dataset.releasePackages.filter((r) => r.workspaceId === this.activeWorkspaceId),
  );

  activeReleases = $derived(this.workspaceReleases.filter((r) => r.status !== 'superseded'));

  filteredReleases = $derived(
    this.activeReleases.filter((r) => {
      const dest = this.workspaceDestinations.find((d) => d.id === r.targetChannelRef);
      const q = this.searchQuery.trim().toLowerCase();
      const matchesPlatform =
        this.platformFilter === 'all' || dest?.platformRef === this.platformFilter;
      const matchesMode =
        this.deliveryModeFilter === 'all' || r.deliveryMode === this.deliveryModeFilter;
      const matchesQuery =
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.revisionId.toLowerCase().includes(q) ||
        (dest?.displayName.toLowerCase().includes(q) ?? false);
      return matchesPlatform && matchesMode && matchesQuery;
    }),
  );

  workspacePublications = $derived(
    this.dataset.publicationRecords.filter((p) => p.workspaceId === this.activeWorkspaceId),
  );

  workspaceManualPackages = $derived(
    this.dataset.manualPackages.filter((m) => m.workspaceId === this.activeWorkspaceId),
  );

  workspaceIncidents = $derived(
    this.dataset.incidents.filter((i) => i.workspaceId === this.activeWorkspaceId),
  );

  workspaceReconciliations = $derived(
    this.dataset.reconciliationProposals.filter((r) => r.workspaceId === this.activeWorkspaceId),
  );

  workspaceRemoteDrifts = $derived(
    this.dataset.remoteDriftRecords.filter((d) => d.workspaceId === this.activeWorkspaceId),
  );

  workspaceMetrics = $derived(
    this.dataset.metricSnapshots.filter((m) => m.workspaceId === this.activeWorkspaceId),
  );

  workspaceInteractions = $derived(
    this.dataset.audienceInteractions.filter((a) => a.workspaceId === this.activeWorkspaceId),
  );

  workspaceCompetitors = $derived(
    this.dataset.competitors.filter((c) => c.workspaceId === this.activeWorkspaceId),
  );

  workspaceCompetitorObservations = $derived(
    this.dataset.competitorObservations.filter((o) => o.workspaceId === this.activeWorkspaceId),
  );

  workspaceJourneys = $derived(
    this.dataset.journeys.filter((j) => j.workspaceId === this.activeWorkspaceId),
  );

  workspaceCouncilRecs = $derived(
    this.dataset.councilRecommendations.filter((c) => c.workspaceId === this.activeWorkspaceId),
  );

  workspaceHandoffs = $derived(
    this.dataset.handoffPreviews.filter((h) => h.workspaceId === this.activeWorkspaceId),
  );

  // -------------------------------------------------------------------------
  // Selected Active Records
  // -------------------------------------------------------------------------

  selectedDestination = $derived<ChannelDestination | undefined>(
    this.workspaceDestinations.find((d) => d.id === this.selectedChannelId) ??
      this.workspaceDestinations[0],
  );

  selectedAccount = $derived<ChannelAccount | undefined>(
    this.selectedDestination
      ? this.workspaceAccounts.find((a) => a.id === this.selectedDestination!.accountRef)
      : this.workspaceAccounts[0],
  );

  selectedConnection = $derived(
    this.selectedDestination?.connectionRef
      ? this.dataset.connections.find((c) => c.id === this.selectedDestination!.connectionRef)
      : undefined,
  );

  selectedRelease = $derived<ReleasePackage | undefined>(
    this.workspaceReleases.find((r) => r.revisionId === this.selectedReleaseRevisionId) ??
      this.activeReleases[0],
  );

  selectedVariant = $derived<DistributionVariantBinding | undefined>(
    this.workspaceVariants.find((v) => v.id === this.selectedVariantId) ??
      (this.selectedRelease
        ? this.workspaceVariants.find((v) => v.id === this.selectedRelease!.variantBindingRef)
        : this.planVariants[0]),
  );

  selectedIncident = $derived(
    this.workspaceIncidents.find((i) => i.id === this.selectedIncidentId) ??
      this.workspaceIncidents[0],
  );

  selectedInteraction = $derived(
    this.workspaceInteractions.find((i) => i.id === this.selectedInteractionId) ??
      this.workspaceInteractions[0],
  );

  selectedCompetitor = $derived(
    this.workspaceCompetitors.find((c) => c.id === this.selectedCompetitorId) ??
      this.workspaceCompetitors[0],
  );

  // -------------------------------------------------------------------------
  // Derived Projections & Validations (Single Source of Truth — Section 27)
  // -------------------------------------------------------------------------

  channelPortfolioCards = $derived(
    this.workspaceDestinations.map((dest) => {
      const platform = this.dataset.platforms.find((p) => p.id === dest.platformRef);
      const account = this.workspaceAccounts.find((a) => a.id === dest.accountRef);
      const connection = this.dataset.connections.find((c) => c.id === dest.connectionRef);
      const publishSnap = this.dataset.capabilitySnapshots.find(
        (s) => s.channelRef === dest.id && s.operation === 'publish',
      );
      const operational = deriveChannelOperationalStatus({
        destination: dest,
        account,
        connection,
        publishSnapshot: publishSnap,
        openIncidents: this.workspaceIncidents,
        clockIso: this.dataset.evaluationClockIso,
      });
      const destReleases = this.activeReleases.filter((r) => r.targetChannelRef === dest.id);
      const scheduledCount = destReleases.filter((r) => r.calendarEventRef !== null).length;
      const pendingCount = destReleases.length;
      const openIncidentsCount = this.workspaceIncidents.filter(
        (i) =>
          i.affectedDestinationRefs.includes(dest.id) &&
          i.status !== 'resolved' &&
          i.status !== 'closed',
      ).length;
      const metricSnap = this.workspaceMetrics.find((m) => m.destinationChannelRef === dest.id);

      return {
        destination: dest,
        platform,
        account,
        connection,
        publishSnap,
        operational,
        pendingCount,
        scheduledCount,
        openIncidentsCount,
        metricSnap,
      };
    }),
  );

  gatesByReleaseId = $derived.by(() => {
    const map = new Map<string, readonly ReleaseGateEvaluation[]>();
    for (const rel of this.workspaceReleases) {
      const story = this.dataset.stories.find((s) => s.id === rel.sourceStoryRef);
      const binding = this.dataset.variantBindings.find((v) => v.id === rel.variantBindingRef);
      const destination = this.dataset.destinations.find((d) => d.id === rel.targetChannelRef);
      const account = this.dataset.accounts.find((a) => a.id === rel.targetAccountRef);
      const connection = this.dataset.connections.find((c) => c.id === destination?.connectionRef);
      const publishSnapshot = this.dataset.capabilitySnapshots.find(
        (s) => s.channelRef === rel.targetChannelRef && s.operation === 'publish',
      );
      const adapter = this.dataset.adapters.find((a) =>
        rel.deliveryMode === 'manual'
          ? a.adapterKind === 'manual-delivery-mock'
          : a.adapterKind === 'native-platform-mock',
      );
      const formatProfile = this.dataset.formatProfiles.find(
        (f) => f.id === binding?.formatProfileRef,
      );
      const requirements = this.dataset.platformRequirements.find(
        (rq) => rq.id === rel.platformRequirementsRevisionRef,
      );
      const metadata = this.dataset.metadataSnapshots.find((m) => m.id === rel.metadataRevisionRef);
      const settings = this.dataset.publicationSettings.find(
        (ps) => ps.id === rel.publicationSettingsRef,
      );
      const authorization = this.dataset.authorizations.findLast(
        (au) => au.releaseRevisionRef === rel.revisionId,
      );
      const calendarEvent = this.dataset.calendarEvents.find(
        (ce) => ce.id === rel.calendarEventRef,
      );

      const evaluated = evaluateReleaseGates({
        release: rel,
        story,
        binding,
        destination,
        account,
        connection,
        publishSnapshot,
        adapter,
        formatProfile,
        requirements,
        assets: this.dataset.assets,
        rightsRecords: this.dataset.rightsRecords,
        metadata,
        settings,
        authorization,
        calendarEvent,
        clockIso: this.dataset.evaluationClockIso,
      });
      map.set(rel.revisionId, evaluated.gates);
    }
    return map;
  });

  readinessByReleaseId = $derived.by(() => {
    const map = new Map<string, ReleaseReadinessStages>();
    for (const rel of this.workspaceReleases) {
      const gates = this.gatesByReleaseId.get(rel.revisionId) ?? [];
      const pub = this.workspacePublications.find(
        (p) => p.releasePackageRevisionRef === rel.revisionId,
      );
      map.set(
        rel.revisionId,
        deriveReleaseReadinessStages({ release: rel, gates, publication: pub }),
      );
    }
    return map;
  });

  queueItems = $derived(
    this.filteredReleases.map((rel) => {
      const dest = this.workspaceDestinations.find((d) => d.id === rel.targetChannelRef);
      const gates = this.gatesByReleaseId.get(rel.revisionId) ?? [];
      const stages = this.readinessByReleaseId.get(rel.revisionId)!;
      const pub = this.workspacePublications.find(
        (p) => p.releasePackageRevisionRef === rel.revisionId,
      );
      const cal = this.dataset.calendarEvents.find((c) => c.id === rel.calendarEventRef);
      const queueStatus = deriveQueueOperationalStatus({
        release: rel,
        stages,
        publication: pub,
      });
      const blockingGates = gates.filter(
        (g) => g.mandatory && (g.outcome === 'block' || g.outcome === 'unknown'),
      );
      return {
        release: rel,
        destination: dest,
        calendarEvent: cal,
        gates,
        stages,
        publication: pub,
        queueStatus,
        blockingGates,
      };
    }),
  );

  selectedReleaseGates = $derived(
    this.selectedRelease ? (this.gatesByReleaseId.get(this.selectedRelease.revisionId) ?? []) : [],
  );

  selectedReleaseStages = $derived(
    this.selectedRelease
      ? this.readinessByReleaseId.get(this.selectedRelease.revisionId)
      : undefined,
  );

  selectedReleasePublication = $derived(
    this.selectedRelease
      ? this.workspacePublications.find(
          (p) => p.releasePackageRevisionRef === this.selectedRelease!.revisionId,
        )
      : undefined,
  );

  selectedManualPassport = $derived<ManualDeliveryPackage | undefined>(
    this.selectedRelease
      ? this.workspaceManualPackages.find(
          (m) => m.releaseRevisionRef === this.selectedRelease!.revisionId,
        )
      : this.workspaceManualPackages[0],
  );

  capabilityDriftFindings = $derived(
    detectCapabilityDrift({
      workspaceId: this.activeWorkspaceId,
      destinations: this.dataset.destinations,
      connections: this.dataset.connections,
      snapshots: this.dataset.capabilitySnapshots,
      variants: this.workspaceVariants,
      releases: this.workspaceReleases,
      manualPackages: this.workspaceManualPackages,
      interactions: this.workspaceInteractions,
      clockIso: this.dataset.evaluationClockIso,
    }),
  );

  releaseCollisions = $derived(
    detectReleaseCollisions({
      releases: this.workspaceReleases,
      publications: this.workspacePublications,
      settings: this.dataset.publicationSettings,
      assets: this.dataset.assets,
      destinations: this.workspaceDestinations,
    }),
  );

  attentionQueue = $derived(
    deriveAttentionQueue({
      publications: this.workspacePublications,
      releases: this.workspaceReleases,
      gatesByReleaseId: this.gatesByReleaseId,
      driftFindings: this.capabilityDriftFindings,
      collisions: this.releaseCollisions,
      manualPackages: this.workspaceManualPackages,
      interactions: this.workspaceInteractions,
    }),
  );

  selectedChannelCapabilityMatrix = $derived(
    ALL_CHANNEL_OPERATIONS.map((operation) => {
      const snap = this.dataset.capabilitySnapshots.find(
        (s) => s.channelRef === this.selectedDestination?.id && s.operation === operation,
      );
      const adapter = this.dataset.adapters.find((a) => a.adapterId === snap?.adapterRevisionRef);
      const resolved = resolveEffectiveCapability({
        workspaceId: this.activeWorkspaceId,
        destination: this.selectedDestination,
        account: this.selectedAccount,
        connection: this.selectedConnection,
        snapshot: snap,
        adapter,
        operation,
        hasOperationAuthorization: true,
        clockIso: this.dataset.evaluationClockIso,
      });
      return {
        operation,
        snapshot: snap,
        resolved,
      };
    }),
  );

  distributionCoverage = $derived(
    this.selectedPlan
      ? calculateDistributionCoverage({
          plan: this.selectedPlan,
          bindings: this.workspaceVariants,
          formatProfiles: this.dataset.formatProfiles,
          destinations: this.workspaceDestinations,
          releases: this.workspaceReleases,
          publications: this.workspacePublications,
        })
      : [],
  );

  selectedVariantGenome = $derived(
    this.selectedPlan && this.selectedVariant
      ? deriveDistributionGenome({
          plan: this.selectedPlan,
          binding: this.selectedVariant,
          destination: this.workspaceDestinations.find(
            (d) => d.id === this.selectedVariant!.targetChannelRef,
          ),
          requirementsRevisionRef:
            this.dataset.platformRequirements.find(
              (rq) =>
                rq.platformRef ===
                this.workspaceDestinations.find(
                  (d) => d.id === this.selectedVariant!.targetChannelRef,
                )?.platformRef,
            )?.id ?? null,
          releases: this.workspaceReleases,
        })
      : undefined,
  );

  selectedVariantMessageIntegrity = $derived(
    this.selectedVariant
      ? inspectMessageIntegrityEvidence({
          binding: this.selectedVariant,
          story: this.selectedStory,
          metadata: this.dataset.metadataSnapshots.find(
            (m) => m.id === this.selectedVariant!.metadataRevisionRef,
          ),
        })
      : undefined,
  );

  releaseBlastRadius = $derived(
    this.selectedStory
      ? calculateReleaseBlastRadius({
          story: this.selectedStory,
          variants: this.workspaceVariants,
          releases: this.workspaceReleases,
          manualPackages: this.workspaceManualPackages,
          publications: this.workspacePublications,
          destinations: this.workspaceDestinations,
        })
      : [],
  );

  partialReleaseOutcome = $derived(
    this.selectedPlan
      ? derivePartialReleaseOutcome({
          plan: this.selectedPlan,
          releases: this.workspaceReleases,
          publications: this.workspacePublications,
          readinessByReleaseId: this.readinessByReleaseId,
        })
      : undefined,
  );

  selectedDispatchAssessment = $derived(
    this.selectedRelease
      ? assessDispatchEligibility({
          release: this.selectedRelease,
          gates: this.selectedReleaseGates,
          collisions: this.releaseCollisions,
          existingPublication: this.selectedReleasePublication,
        })
      : undefined,
  );

  remoteDriftComparisons = $derived(
    this.workspaceRemoteDrifts.map((record) => ({
      record,
      comparison: compareRemotePublicationSnapshots(record),
    })),
  );

  metricComparabilityDemo = $derived.by(() => {
    const erReach = this.workspaceMetrics.find((m) => m.id === 'MSNAP-IG-ER-BY-REACH');
    const erFollowers = this.workspaceMetrics.find((m) => m.id === 'MSNAP-IG-ER-BY-FOLLOWERS');
    const ytSubs = this.workspaceMetrics.find((m) => m.id === 'MSNAP-YT-SUBS');
    const igFollowers = this.workspaceMetrics.find((m) => m.id === 'MSNAP-IG-FOLLOWERS');

    return {
      erReach,
      erFollowers,
      reachRate: calculateNativeEngagementRate({
        interactions: erReach?.numerator ?? null,
        denominator: erReach?.denominator ?? null,
        denominatorKind: 'reach',
      }),
      followersRate: calculateNativeEngagementRate({
        interactions: erFollowers?.numerator ?? null,
        denominator: erFollowers?.denominator ?? null,
        denominatorKind: 'followers',
      }),
      zeroDenomRate: calculateNativeEngagementRate({
        interactions: erReach?.numerator ?? null,
        denominator: 0,
        denominatorKind: 'reach',
      }),
      erComparison:
        erReach && erFollowers ? assessMetricComparability(erReach, erFollowers) : undefined,
      followerSumComparison:
        ytSubs && igFollowers ? assessMetricComparability(ytSubs, igFollowers) : undefined,
    };
  });

  // -------------------------------------------------------------------------
  // Actions & Bounded Undo/Redo Helpers
  // -------------------------------------------------------------------------

  private captureDraftHistory() {
    this.undoStack = [
      ...this.undoStack.slice(-19),
      cloneDrafts({
        metadataSnapshots: this.dataset.metadataSnapshots,
        audienceInteractions: this.dataset.audienceInteractions,
        reconciliationProposals: this.dataset.reconciliationProposals,
        variantBindings: this.dataset.variantBindings,
        v28WorkspaceBindings: this.dataset.v28Connected.workspaceBindings,
        v28RecoveryProposals: this.dataset.v28Connected.recoveryProposals,
        v29Plans: this.dataset.v29Distribution.plans,
        v29Bindings: this.dataset.v29Distribution.bindings,
        v29Waves: this.dataset.v29Distribution.waves,
        v29Dependencies: this.dataset.v29Distribution.dependencies,
        v29JourneyEdges: this.dataset.v29Distribution.journeyEdges,
        v29Scenarios: this.dataset.v29Distribution.scenarios,
        v29PreparationProposals: this.dataset.v29Distribution.preparationProposals,
      }),
    ];
    this.redoStack = [];
  }

  private guardWritable(action: string): boolean {
    if (!this.readOnly) return true;
    this.statusBanner = {
      tone: 'warn',
      message: `Project is read-only (Paused, Completed, or Cancelled). Resume the project before ${action}.`,
    };
    return false;
  }

  enterScopedWorkspace(params: {
    workspaceId: string;
    workspaceName: string;
    niche?: string;
    projectId?: string | null;
    projectTitle?: string | null;
    readOnly?: boolean;
  }) {
    const exists = this.dataset.workspaces.some((w) => w.id === params.workspaceId);
    if (!exists) {
      this.dataset.workspaces = [
        ...this.dataset.workspaces,
        {
          id: params.workspaceId,
          label: params.workspaceName,
          subtitle:
            params.niche?.trim() ||
            'Session-scoped workspace (starts with zero connected channels and zero releases).',
        },
      ];
    }
    const nextProjectId = params.projectId ?? null;
    const nextProjectTitle = params.projectTitle ?? null;
    const nextReadOnly = Boolean(params.readOnly);
    if (this.activeWorkspaceId !== params.workspaceId) {
      this.setWorkspace(params.workspaceId);
    }
    if (!this.scopedSession) this.scopedSession = true;
    if (this.scopedProjectId !== nextProjectId) this.scopedProjectId = nextProjectId;
    if (this.scopedProjectTitle !== nextProjectTitle) this.scopedProjectTitle = nextProjectTitle;
    if (this.readOnly !== nextReadOnly) this.readOnly = nextReadOnly;
  }

  leaveScopedWorkspace() {
    if (!this.scopedSession) return;
    this.scopedSession = false;
    this.scopedProjectId = null;
    this.scopedProjectTitle = null;
    this.readOnly = false;
    if (
      this.activeWorkspaceId !== 'ws-ai-learning-demo' &&
      this.activeWorkspaceId !== 'ws-empty-channels'
    ) {
      this.setWorkspace('ws-ai-learning-demo');
    }
  }

  stageStudioDeliverable(deliverable: StudioDeliverableRef, targetChannelId?: string) {
    if (!this.guardWritable('staging Studio deliverables into Channels')) {
      return { ok: false, reason: 'Project is read-only.' };
    }
    const channelId =
      targetChannelId || this.selectedChannelId || this.workspaceDestinations[0]?.id;
    if (!channelId) {
      const msg =
        'No channel destination configured in this workspace yet. Create a credential-free local channel first.';
      this.statusBanner = { tone: 'warn', message: msg };
      return { ok: false, reason: msg };
    }
    const res = stageStudioDeliverableIntoChannelsDataset(this.dataset, deliverable, channelId);
    if (res.duplicate) {
      this.statusBanner = {
        tone: 'warn',
        message: res.reason ?? 'Duplicate release package prevented.',
      };
      return res;
    }
    if (!res.ok || !res.releasePackage) {
      this.statusBanner = {
        tone: 'block',
        message: res.reason ?? 'Studio deliverable blocked by release eligibility gates.',
      };
      return res;
    }
    this.selectedReleaseRevisionId = res.releasePackage.revisionId;
    this.selectedChannelId = res.releasePackage.targetChannelRef;
    this.selectedPlanId = res.releasePackage.distributionPlanRef;
    this.selectedVariantId = res.releasePackage.variantBindingRef;
    this.statusBanner = {
      tone: 'ok',
      message: `Staged scoped release package "${res.releasePackage.revisionId}" from Studio (${deliverable.versionLabel}). Explicit human authorization is still required before simulated publishing.`,
    };
    return res;
  }

  syncStudioDeliverableDrift(params: {
    workspaceId: string;
    projectId: string;
    assetId: string;
    currentAssetVersionId: string;
    currentRightsCleared: boolean;
  }) {
    const res = invalidateScopedChannelReleasesOnDrift(this.dataset, params);
    if (res.invalidatedReleaseIds.length > 0) {
      this.statusBanner = {
        tone: 'warn',
        message: `Upstream asset/rights change invalidated ${res.invalidatedReleaseIds.length} scoped release package(s) and prior publishing authorizations.`,
      };
    }
    return res;
  }

  listScopedReleaseEvidence(
    workspaceId: string,
    projectId?: string,
  ): readonly ScopedReleaseEvidenceRef[] {
    return extractScopedReleaseEvidence(this.dataset, workspaceId, projectId);
  }

  undoDraft() {
    if (!this.guardWritable('undoing draft edits')) return;
    const prev = this.undoStack.at(-1);
    if (!prev) return;
    const current = cloneDrafts({
      metadataSnapshots: this.dataset.metadataSnapshots,
      audienceInteractions: this.dataset.audienceInteractions,
      reconciliationProposals: this.dataset.reconciliationProposals,
      variantBindings: this.dataset.variantBindings,
      v28WorkspaceBindings: this.dataset.v28Connected.workspaceBindings,
      v28RecoveryProposals: this.dataset.v28Connected.recoveryProposals,
      v29Plans: this.dataset.v29Distribution.plans,
      v29Bindings: this.dataset.v29Distribution.bindings,
      v29Waves: this.dataset.v29Distribution.waves,
      v29Dependencies: this.dataset.v29Distribution.dependencies,
      v29JourneyEdges: this.dataset.v29Distribution.journeyEdges,
      v29Scenarios: this.dataset.v29Distribution.scenarios,
      v29PreparationProposals: this.dataset.v29Distribution.preparationProposals,
    });
    this.redoStack = [...this.redoStack, current];
    this.undoStack = this.undoStack.slice(0, -1);
    this.dataset.metadataSnapshots = [...prev.metadataSnapshots];
    this.dataset.audienceInteractions = [...prev.audienceInteractions];
    this.dataset.reconciliationProposals = [...prev.reconciliationProposals];
    this.dataset.variantBindings = [...prev.variantBindings];
    this.dataset.v28Connected.workspaceBindings = [...prev.v28WorkspaceBindings];
    this.dataset.v28Connected.recoveryProposals = [...prev.v28RecoveryProposals];
    this.dataset.v29Distribution.plans = [...prev.v29Plans];
    this.dataset.v29Distribution.bindings = [...prev.v29Bindings];
    this.dataset.v29Distribution.waves = [...prev.v29Waves];
    this.dataset.v29Distribution.dependencies = [...prev.v29Dependencies];
    this.dataset.v29Distribution.journeyEdges = [...prev.v29JourneyEdges];
    this.dataset.v29Distribution.scenarios = [...prev.v29Scenarios];
    this.dataset.v29Distribution.preparationProposals = [...prev.v29PreparationProposals];
    this.statusBanner = {
      tone: 'info',
      message:
        'Reverted uncommitted draft changes. Frozen capability snapshots, distribution intent payloads, release revisions, and publication receipts remain untouched.',
    };
  }

  redoDraft() {
    if (!this.guardWritable('redoing draft edits')) return;
    const next = this.redoStack.at(-1);
    if (!next) return;
    const current = cloneDrafts({
      metadataSnapshots: this.dataset.metadataSnapshots,
      audienceInteractions: this.dataset.audienceInteractions,
      reconciliationProposals: this.dataset.reconciliationProposals,
      variantBindings: this.dataset.variantBindings,
      v28WorkspaceBindings: this.dataset.v28Connected.workspaceBindings,
      v28RecoveryProposals: this.dataset.v28Connected.recoveryProposals,
      v29Plans: this.dataset.v29Distribution.plans,
      v29Bindings: this.dataset.v29Distribution.bindings,
      v29Waves: this.dataset.v29Distribution.waves,
      v29Dependencies: this.dataset.v29Distribution.dependencies,
      v29JourneyEdges: this.dataset.v29Distribution.journeyEdges,
      v29Scenarios: this.dataset.v29Distribution.scenarios,
      v29PreparationProposals: this.dataset.v29Distribution.preparationProposals,
    });
    this.undoStack = [...this.undoStack, current];
    this.redoStack = this.redoStack.slice(0, -1);
    this.dataset.metadataSnapshots = [...next.metadataSnapshots];
    this.dataset.audienceInteractions = [...next.audienceInteractions];
    this.dataset.reconciliationProposals = [...next.reconciliationProposals];
    this.dataset.variantBindings = [...next.variantBindings];
    this.dataset.v28Connected.workspaceBindings = [...next.v28WorkspaceBindings];
    this.dataset.v28Connected.recoveryProposals = [...next.v28RecoveryProposals];
    this.dataset.v29Distribution.plans = [...next.v29Plans];
    this.dataset.v29Distribution.bindings = [...next.v29Bindings];
    this.dataset.v29Distribution.waves = [...next.v29Waves];
    this.dataset.v29Distribution.dependencies = [...next.v29Dependencies];
    this.dataset.v29Distribution.journeyEdges = [...next.v29JourneyEdges];
    this.dataset.v29Distribution.scenarios = [...next.v29Scenarios];
    this.dataset.v29Distribution.preparationProposals = [...next.v29PreparationProposals];
    this.statusBanner = {
      tone: 'info',
      message: 'Reapplied uncommitted draft changes.',
    };
  }

  resetDataset() {
    this.publishingItems = [];
    this.operations = {};
    this.competition = {};
    this.community = null;
    this.dataset = createChannelsFixtureDataset();
    this.activeWorkspaceId = 'ws-ai-learning-demo';
    this.selectedChannelId = 'CHN-YT-MAIN';
    this.selectedOperation = 'publish';
    this.selectedPlanId = 'DPLAN-ST024-01';
    this.selectedVariantId = 'VAR-ST024-YT';
    this.selectedReleaseRevisionId = 'REL-ST024-YT-r1';
    this.selectedIncidentId = 'INC-FB-UNKNOWN-01';
    this.selectedInteractionId = 'CMT-ST021-01';
    this.selectedCompetitorId = 'COMP-FRAMETHEORY';
    this.selectedPresetId = 'PRESET-ST024-SLICE';
    this.searchQuery = '';
    this.platformFilter = 'all';
    this.deliveryModeFilter = 'all';
    this.v28Mode = 'topology';
    this.v28LifecycleFilter = 'all';
    this.v28IdentityFilter = 'all';
    this.v28FreshnessFilter = 'all';
    this.v28ShowUnassigned = false;
    this.v28SelectedConnectionRouteId = '';
    this.v28ActiveImpactReport = null;
    this.v28ActiveDisconnectPreview = null;
    this.v28WizardDraft = createInitialWizardDraft('ws-ai-learning-demo');
    this.v28SavedIncompleteWizardDraft = null;
    this.v29Mode = 'atlas';
    this.v29BottomDockTab = 'integrity';
    this.v29SelectedPlanRevisionId = 'DST-024@v2';
    this.v29SelectedBindingRevisionId = 'DB-001@r2';
    this.v29SelectedScenarioId = 'SCEN-024-BALANCED';
    this.v29AtlasPurposeFilter = 'all';
    this.v29AtlasDestinationFilter = 'all';
    this.v29AtlasLocaleFilter = 'all';
    this.v29AtlasWaveFilter = 'all';
    this.v29AtlasZoom = 100;
    this.v29CoverageScope = 'entire-plan';
    this.v29CoverageBasis = 'reviewed-eligible';
    this.v29ScenarioAdoptionPreviewDiff = null;
    this.undoStack = [];
    this.redoStack = [];
    this.statusBanner = {
      tone: 'info',
      message:
        'Reset Channels V27, Connected Channels V28 & Distribution V29 deterministic baseline.',
    };
  }

  dropLegacyInteractionHistory(workspace: string, id: string) {
    const clean = (snapshot: EditableDraftSnapshot) => ({
      ...snapshot,
      audienceInteractions: snapshot.audienceInteractions.filter(
        (x) => x.id !== id || x.workspaceId !== workspace,
      ),
    });
    this.undoStack = this.undoStack.map(clean);
    this.redoStack = this.redoStack.map(clean);
  }

  setWorkspace(workspaceId: string) {
    const scopeTransition = validateScopeTransition({
      nextWorkspaceId: workspaceId,
      previousDestinationId: this.selectedChannelId,
      destinations: this.dataset.v28Connected.destinations,
      bindings: this.dataset.v28Connected.workspaceBindings,
    });
    this.activeWorkspaceId = workspaceId;
    const nextDests = this.dataset.destinations.filter((d) =>
      d.workspaceAccessRefs.includes(workspaceId),
    );
    const nextPlans = this.dataset.distributionPlans.filter((p) => p.workspaceId === workspaceId);
    const nextRels = this.dataset.releasePackages.filter(
      (r) => r.workspaceId === workspaceId && r.status !== 'superseded',
    );
    const nextIncs = this.dataset.incidents.filter((i) => i.workspaceId === workspaceId);
    const nextInts = this.dataset.audienceInteractions.filter((i) => i.workspaceId === workspaceId);
    const nextComps = this.dataset.competitors.filter((c) => c.workspaceId === workspaceId);

    const nextV29Plans = this.dataset.v29Distribution.plans.filter(
      (p) => p.workspaceId === workspaceId && p.status !== 'superseded' && p.status !== 'archived',
    );
    const nextV29Plan = nextV29Plans[0];
    const nextV29Bindings = nextV29Plan
      ? this.dataset.v29Distribution.bindings.filter(
          (b) => b.workspaceId === workspaceId && b.planId === nextV29Plan.id,
        )
      : [];
    const nextV29Scenarios = nextV29Plan
      ? this.dataset.v29Distribution.scenarios.filter(
          (sc) => sc.basePlanRevisionRef === nextV29Plan.revisionId,
        )
      : [];

    this.selectedChannelId = scopeTransition.nextDestinationId || nextDests[0]?.id || '';
    this.selectedPlanId = nextPlans[0]?.id ?? '';
    this.selectedReleaseRevisionId = nextRels[0]?.revisionId ?? '';
    this.selectedVariantId = nextRels[0]?.variantBindingRef ?? '';
    this.selectedIncidentId = nextIncs[0]?.id ?? '';
    this.selectedInteractionId = nextInts[0]?.id ?? '';
    this.selectedCompetitorId = nextComps[0]?.id ?? '';
    this.v28SelectedConnectionRouteId = '';
    this.v28ActiveImpactReport = null;
    this.v28ActiveDisconnectPreview = null;
    this.v29SelectedPlanRevisionId = nextV29Plan?.revisionId ?? '';
    this.v29SelectedBindingRevisionId = nextV29Bindings[0]?.revisionId ?? '';
    this.v29SelectedScenarioId = nextV29Scenarios[0]?.id ?? '';
    this.v29ScenarioAdoptionPreviewDiff = null;
    this.statusBanner = null;
    this.v28WizardDraft = {
      ...this.v28WizardDraft,
      targetWorkspaceId: workspaceId,
    };
    this.undoStack = [];
    this.redoStack = [];
  }

  applyScenarioPreset(presetId: string) {
    const preset = this.dataset.scenarioPresets.find((p) => p.id === presetId);
    if (!preset) return;
    this.selectedPresetId = preset.id;
    this.setWorkspace(preset.workspaceId);
    if (preset.focusChannelId) this.selectedChannelId = preset.focusChannelId;
    if (preset.focusReleaseRevisionId) {
      this.selectedReleaseRevisionId = preset.focusReleaseRevisionId;
      const rel = this.dataset.releasePackages.find(
        (r) => r.revisionId === preset.focusReleaseRevisionId,
      );
      if (rel) {
        this.selectedPlanId = rel.distributionPlanRef;
        this.selectedVariantId = rel.variantBindingRef;
      }
    }
    if (preset.focusIncidentId) this.selectedIncidentId = preset.focusIncidentId;
    this.statusBanner = {
      tone: 'info',
      message: `Loaded ${preset.code}: ${preset.label} — ${preset.description}`,
    };
  }

  selectRelease(revisionId: string) {
    const rel = this.workspaceReleases.find((r) => r.revisionId === revisionId);
    if (!rel) return;
    this.selectedReleaseRevisionId = rel.revisionId;
    this.selectedChannelId = rel.targetChannelRef;
    this.selectedVariantId = rel.variantBindingRef;
    this.selectedPlanId = rel.distributionPlanRef;
  }

  // Local credential-free account & channel fixture creation (Section 10.1)
  createLocalChannelFixture(input: {
    platformRef: string;
    accountName: string;
    channelName: string;
    handleLabel: string;
    deliveryMode: 'direct' | 'manual';
  }) {
    if (!this.guardWritable('creating a local channel fixture')) return;
    if (!input.accountName.trim() || !input.channelName.trim()) {
      this.statusBanner = {
        tone: 'warn',
        message:
          'Provide both account display name and channel display name (no credentials collected).',
      };
      return;
    }
    const suffix = String(this.dataset.destinations.length + 1).padStart(2, '0');
    const accId = `ACC-LOCAL-${suffix}`;
    const chId = `CHN-LOCAL-${suffix}`;
    const connId = `CONN-LOCAL-${suffix}`;

    const newAcc: ChannelAccount = {
      id: accId,
      platformRef: input.platformRef,
      displayName: input.accountName.trim(),
      accountType: 'Local Demo Fixture Account (Zero Credentials)',
      workspaceAccessRefs: [this.activeWorkspaceId],
      channelRefs: [chId],
      connectionRefs: [connId],
      origin: 'synthetic-fixture',
    };
    const newDest: ChannelDestination = {
      id: chId,
      platformRef: input.platformRef,
      accountRef: accId,
      displayName: input.channelName.trim(),
      handleLabel: input.handleLabel.trim() || '@local-demo',
      externalChannelId: null,
      connectionRef: connId,
      workspaceAccessRefs: [this.activeWorkspaceId],
      origin: 'synthetic-fixture',
    };

    this.dataset.accounts = [...this.dataset.accounts, newAcc];
    this.dataset.destinations = [...this.dataset.destinations, newDest];
    this.dataset.connections = [
      ...this.dataset.connections,
      {
        id: connId,
        accountRef: accId,
        adapterRevisionRef:
          input.deliveryMode === 'manual' ? 'ADP-MOCK-MANUAL-PASSPORT-V27' : 'ADP-MOCK-NATIVE-V27',
        status: input.deliveryMode === 'manual' ? 'not-connected' : 'connected',
        grantedScopeRefs: input.deliveryMode === 'manual' ? [] : ['local.publish.sim'],
        checkedAt: this.dataset.evaluationClockIso,
        expiresAt: '2027-02-01T00:00:00Z',
        origin: 'synthetic-fixture',
      },
    ];
    this.dataset.capabilitySnapshots = [
      ...this.dataset.capabilitySnapshots,
      {
        id: `CAP-LOCAL-${suffix}-PUBLISH`,
        platformRef: input.platformRef,
        accountRef: accId,
        channelRef: chId,
        connectionRef: connId,
        operation: 'publish',
        availability: input.deliveryMode === 'manual' ? 'unsupported' : 'supported',
        requiredScopeRefs: input.deliveryMode === 'manual' ? [] : ['local.publish.sim'],
        effectivePermissionRefs: input.deliveryMode === 'manual' ? [] : ['local.publish.sim'],
        restrictionRefs:
          input.deliveryMode === 'manual' ? ['FIRST_CLASS_MANUAL_PASSPORT_ONLY'] : [],
        deliveryModes: input.deliveryMode === 'manual' ? ['manual'] : ['direct', 'manual'],
        requirementsRevisionRef: null,
        sourceDocumentRef: 'fixture://local-channel-creation',
        adapterRevisionRef:
          input.deliveryMode === 'manual' ? 'ADP-MOCK-MANUAL-PASSPORT-V27' : 'ADP-MOCK-NATIVE-V27',
        checkedAt: this.dataset.evaluationClockIso,
        expiresAt: '2027-02-01T00:00:00Z',
        origin: 'synthetic-fixture',
      },
    ];
    this.selectedChannelId = chId;
    this.statusBanner = {
      tone: 'ok',
      message: `Created local synthetic channel fixture "${newDest.displayName}" (${input.deliveryMode}) with zero real credentials.`,
    };
  }

  simulateConnectionRecovery(
    channelId: string,
    mode: 'refresh-simulated-snapshot' | 'switch-to-manual-review',
  ) {
    const dest = this.workspaceDestinations.find((d) => d.id === channelId);
    if (!dest) return;
    if (mode === 'refresh-simulated-snapshot') {
      this.dataset.connections = this.dataset.connections.map((c) =>
        c.id === dest.connectionRef
          ? {
              ...c,
              status: 'connected',
              checkedAt: this.dataset.evaluationClockIso,
              expiresAt: '2027-02-13T18:00:00Z',
            }
          : c,
      );
      this.dataset.capabilitySnapshots = this.dataset.capabilitySnapshots.map((s) =>
        s.channelRef === channelId
          ? {
              ...s,
              checkedAt: this.dataset.evaluationClockIso,
              expiresAt: '2027-02-13T18:00:00Z',
            }
          : s,
      );
      this.statusBanner = {
        tone: 'info',
        message: `Simulated capability snapshot refresh completed for ${dest.displayName} (no live OAuth flow opened).`,
      };
    } else {
      this.statusBanner = {
        tone: 'warn',
        message: `Staged manual delivery recovery review for ${dest.displayName}. Existing direct authorizations are NOT silently converted; create and authorize a new manual release revision.`,
      };
    }
  }

  // Update draft metadata or branch immutable release revision (Section 12.2)
  updateReleaseCaptionOrBranch(releaseRevisionId: string, nextCaption: string) {
    if (!this.guardWritable('editing release metadata')) return;
    const rel = this.workspaceReleases.find((r) => r.revisionId === releaseRevisionId);
    if (!rel) return;

    if (rel.immutableLocked || rel.status === 'authorized') {
      this.statusBanner = {
        tone: 'block',
        message: `BLOCKED: Release ${rel.revisionId} is immutable/authorized (${rel.releaseFingerprint}). Use "Create New Draft Revision" to modify payload without overwriting approved history.`,
      };
      return;
    }

    this.captureDraftHistory();
    this.dataset.metadataSnapshots = this.dataset.metadataSnapshots.map((m) =>
      m.id === rel.metadataRevisionRef ? { ...m, caption: nextCaption } : m,
    );
    this.statusBanner = {
      tone: 'ok',
      message: `Updated editable draft caption on ${rel.metadataRevisionRef} (Undo available).`,
    };
  }

  restoreMissingQualificationOnVariant(variantId: string) {
    if (!this.guardWritable('updating variant metadata')) return;
    const binding = this.workspaceVariants.find((v) => v.id === variantId);
    const story = this.selectedStory;
    if (!binding || !story) return;
    this.captureDraftHistory();
    this.dataset.metadataSnapshots = this.dataset.metadataSnapshots.map((m) =>
      m.id === binding.metadataRevisionRef
        ? {
            ...m,
            includedQualifications: [...story.requiredQualificationNotes],
          }
        : m,
    );
    this.statusBanner = {
      tone: 'ok',
      message: `Restored required source qualification on ${binding.metadataRevisionRef}. Note: Mandatory rights block remains enforced independently.`,
    };
  }

  branchImmutableReleaseToDraft(
    releaseRevisionId: string,
    requestedDeliveryMode?: 'direct' | 'assisted' | 'manual',
  ) {
    if (!this.guardWritable('branching release revisions')) return;
    const rel = this.workspaceReleases.find((r) => r.revisionId === releaseRevisionId);
    if (!rel) return;
    const maxRev = this.workspaceReleases
      .filter((r) => r.id === rel.id)
      .reduce((max, r) => Math.max(max, r.revision), rel.revision);
    const nextRevNumber = maxRev + 1;
    const nextMetaId = `${rel.metadataRevisionRef}-draft-r${nextRevNumber}`;
    const currentMeta = this.dataset.metadataSnapshots.find(
      (m) => m.id === rel.metadataRevisionRef,
    );
    if (currentMeta && !this.dataset.metadataSnapshots.some((m) => m.id === nextMetaId)) {
      this.dataset.metadataSnapshots = [
        ...this.dataset.metadataSnapshots,
        {
          ...currentMeta,
          id: nextMetaId,
          revisionId: `r${nextRevNumber}`,
        },
      ];
    }
    const { nextDraft } = createReleaseRevision({
      previous: { ...rel, revision: maxRev },
      changes: {
        metadataRevisionRef: currentMeta ? nextMetaId : rel.metadataRevisionRef,
        ...(requestedDeliveryMode ? { deliveryMode: requestedDeliveryMode } : {}),
      },
      createdAt: this.dataset.evaluationClockIso,
    });
    const finalDraft: ReleasePackage = {
      ...nextDraft,
      supersedesRevisionId: rel.revisionId,
    };
    this.dataset.releasePackages = [...this.dataset.releasePackages, finalDraft];
    this.selectedReleaseRevisionId = finalDraft.revisionId;
    this.statusBanner = {
      tone: 'info',
      message: `Created draft revision ${finalDraft.revisionId} (${finalDraft.releaseFingerprint}) superseding ${rel.revisionId}. Previous authorization ${rel.revisionId} remains preserved in history and does NOT transfer automatically.`,
    };
  }

  authorizeReleaseInSimulation(releaseRevisionId: string) {
    if (!this.guardWritable('authorizing release packages')) return;
    const rel = this.workspaceReleases.find((r) => r.revisionId === releaseRevisionId);
    if (!rel) return;
    if (rel.status === 'superseded' || rel.status === 'suspended') {
      this.statusBanner = {
        tone: 'block',
        message: `AUTHORIZATION BLOCKED: Release ${rel.revisionId} is "${rel.status}". Branch a new draft revision before authorizing.`,
      };
      return;
    }
    const alreadyPublished = this.workspacePublications.some(
      (p) => p.releasePackageRevisionRef === rel.revisionId,
    );
    if (alreadyPublished) {
      this.statusBanner = {
        tone: 'block',
        message: `AUTHORIZATION BLOCKED: Release ${rel.revisionId} already has historical publication evidence.`,
      };
      return;
    }
    const existingActiveAuth = this.dataset.authorizations.find(
      (a) => a.releaseRevisionRef === rel.revisionId && !a.revoked,
    );
    if (rel.immutableLocked && rel.status === 'authorized' && existingActiveAuth) {
      this.statusBanner = {
        tone: 'info',
        message: `Release ${rel.revisionId} is already locked and authorized under ${existingActiveAuth.id}.`,
      };
      return;
    }
    if (rel.calendarEventRef) {
      const cal = this.dataset.calendarEvents.find(
        (c) => c.id === rel.calendarEventRef && c.workspaceId === rel.workspaceId,
      );
      if (!cal) {
        this.statusBanner = {
          tone: 'block',
          message: `AUTHORIZATION BLOCKED: Referenced Calendar event ${rel.calendarEventRef} is missing or out of workspace scope.`,
        };
        return;
      }
      const temporal = validateCalendarEventTemporalIntegrity(cal, this.dataset.evaluationClockIso);
      if (temporal.outcome !== 'temporal-valid') {
        this.statusBanner = {
          tone: 'block',
          message: `AUTHORIZATION BLOCKED: ${temporal.summary}`,
        };
        return;
      }
    }
    const gates = this.gatesByReleaseId.get(rel.revisionId) ?? [];
    const nonAuthBlocks = gates.filter(
      (g) =>
        g.category !== 'human-authorization' &&
        g.mandatory &&
        (g.outcome === 'block' || g.outcome === 'unknown'),
    );
    if (nonAuthBlocks.length > 0) {
      this.statusBanner = {
        tone: 'block',
        message: `AUTHORIZATION BLOCKED: Release ${rel.revisionId} fails mandatory non-compensatory preflight gate(s): ${nonAuthBlocks.map((g) => g.category).join(', ')}.`,
      };
      return;
    }

    const fp = calculateReleaseFingerprint(rel);
    const priorForRev = this.dataset.authorizations.filter(
      (a) => a.releaseRevisionRef === rel.revisionId,
    ).length;
    const authId =
      priorForRev === 0
        ? `AUTH-SIM-${rel.revisionId}`
        : `AUTH-SIM-${rel.revisionId}-${priorForRev + 1}`;
    const newAuth: ReleaseAuthorizationBinding = {
      id: authId,
      governanceAuthorizationRef: `GOV-SIM-${rel.revisionId}-${this.dataset.authorizations.length + 1}`,
      releaseRevisionRef: rel.revisionId,
      releaseFingerprint: fp,
      destinationChannelRef: rel.targetChannelRef,
      operation: 'publish',
      deliveryMode: rel.deliveryMode,
      authorizedByRole: 'Human Reviewer (Simulated Governance Binding)',
      validFrom: this.dataset.evaluationClockIso,
      expiresAt: '2026-12-28T23:59:59Z',
      revoked: false,
      origin: 'synthetic-fixture',
    };
    // Preserve historical authorizations in audit log; append new binding without erasing revoked/prior entries.
    this.dataset.authorizations = [...this.dataset.authorizations, newAuth];
    this.dataset.releasePackages = this.dataset.releasePackages.map((r) =>
      r.revisionId === rel.revisionId
        ? { ...r, releaseFingerprint: fp, immutableLocked: true, status: 'authorized' }
        : r,
    );
    this.statusBanner = {
      tone: 'ok',
      message: `Bound simulated authorization ${authId} to exact fingerprint ${fp} (${rel.deliveryMode}). Revision ${rel.revisionId} is now immutable.`,
    };
  }

  linkCalendarEventToRelease(
    releaseRevisionId: string,
    calendarEventId: string,
    expectedRevision?: number,
  ) {
    const result = linkReleaseCalendarEvent({
      workspaceId: this.activeWorkspaceId,
      projectId: this.scopedProjectId,
      readOnly: this.readOnly,
      releaseRevisionId,
      expectedRevision,
      calendarEventId,
      releases: this.dataset.releasePackages,
      calendarEvents: this.dataset.calendarEvents,
      authorizations: this.dataset.authorizations,
      publications: this.dataset.publicationRecords,
      workspaceBindings: this.dataset.v28Connected.workspaceBindings,
      clockIso: this.dataset.evaluationClockIso,
    });
    if (result.outcome !== 'linked') {
      this.statusBanner = {
        tone: 'block',
        message: result.assessment.summary,
      };
      return result;
    }
    this.dataset.releasePackages = [...result.nextReleases];
    this.dataset.authorizations = [...result.nextAuthorizations];
    this.statusBanner = {
      tone: 'ok',
      message: result.assessment.summary,
    };
    return result;
  }

  branchReleaseForCalendarEvent(
    releaseRevisionId: string,
    calendarEventId: string,
    expectedRevision?: number,
  ) {
    const result = branchReleaseWithCalendarEvent({
      workspaceId: this.activeWorkspaceId,
      projectId: this.scopedProjectId,
      readOnly: this.readOnly,
      releaseRevisionId,
      expectedRevision,
      calendarEventId,
      releases: this.dataset.releasePackages,
      calendarEvents: this.dataset.calendarEvents,
      authorizations: this.dataset.authorizations,
      publications: this.dataset.publicationRecords,
      workspaceBindings: this.dataset.v28Connected.workspaceBindings,
      clockIso: this.dataset.evaluationClockIso,
    });
    if (result.outcome !== 'branched' || !result.updatedRelease) {
      this.statusBanner = {
        tone: 'block',
        message: result.assessment.summary,
      };
      return result;
    }
    this.dataset.releasePackages = [...result.nextReleases];
    this.dataset.authorizations = [...result.nextAuthorizations];
    this.selectedReleaseRevisionId = result.updatedRelease.revisionId;
    this.statusBanner = {
      tone: 'info',
      message: result.assessment.summary,
    };
    return result;
  }

  invalidateReleasesForCalendarScheduleChange(calendarEventId: string) {
    const result = invalidateAuthorizationsForSchedulingChange({
      workspaceId: this.activeWorkspaceId,
      calendarEventId,
      releases: this.dataset.releasePackages,
      authorizations: this.dataset.authorizations,
      publications: this.dataset.publicationRecords,
    });
    if (
      result.invalidatedReleaseRevisionIds.length > 0 ||
      result.invalidatedAuthorizationIds.length > 0
    ) {
      this.dataset.releasePackages = [...result.nextReleases];
      this.dataset.authorizations = [...result.nextAuthorizations];
      this.statusBanner = {
        tone: 'warn',
        message: `Calendar window ${calendarEventId} changed: invalidated ${result.invalidatedAuthorizationIds.length} authorization(s) across ${result.invalidatedReleaseRevisionIds.join(', ')}. Historical delivery records preserved untouched; branch and authorize a new release revision to proceed.`,
      };
    }
    return result;
  }

  // Section 32.3 Steps 14–17: Simulated Dispatch -> Processing -> Synthetic Receipt -> Verification
  simulateAuthorizedDispatch(releaseRevisionId: string) {
    if (!this.guardWritable('dispatching simulated publications')) return;
    const rel = this.workspaceReleases.find((r) => r.revisionId === releaseRevisionId);
    if (!rel) return;
    const gates = this.gatesByReleaseId.get(rel.revisionId) ?? [];
    const existingPub = this.workspacePublications.find(
      (p) => p.releasePackageRevisionRef === rel.revisionId,
    );
    const check = assessDispatchEligibility({
      release: rel,
      gates,
      collisions: this.releaseCollisions,
      existingPublication: existingPub,
    });
    if (check.outcome !== 'dispatch-eligible-in-simulation') {
      this.statusBanner = {
        tone: 'block',
        message: check.summary,
      };
      return;
    }

    const pubId = `PUB-SIM-${rel.revisionId}`;
    const newPub: PublicationRecord = {
      id: pubId,
      workspaceId: rel.workspaceId,
      releasePackageRevisionRef: rel.revisionId,
      destinationChannelRef: rel.targetChannelRef,
      publicationIntentRef: `INTENT-${rel.id}`,
      operationRef: `RUN-CHN-SIM-${rel.revision}`,
      attemptRefs: [`ATT-${rel.id}-1`],
      providerIdempotencySupported: true,
      externalPublicationId: null,
      externalUrl: null,
      receiptRefs: [],
      executionState: 'dispatching',
      publicationOutcome: 'not-published',
      verificationState: 'pending',
      reconciliationState: 'not-required',
      publishedAt: null,
      lastVerifiedAt: null,
      origin: 'synthetic-fixture',
    };
    this.dataset.publicationRecords = [...this.dataset.publicationRecords, newPub];
    this.statusBanner = {
      tone: 'info',
      message: `Step 14: Simulated dispatch initiated for ${rel.revisionId} (executionState="dispatching", publicationOutcome="not-published"). Dispatch is NOT publication.`,
    };
  }

  simulateMediaProcessing(releaseRevisionId: string) {
    if (!this.guardWritable('advancing simulated media processing')) return;
    const pub = this.workspacePublications.find(
      (p) => p.releasePackageRevisionRef === releaseRevisionId,
    );
    if (!pub || pub.executionState !== 'dispatching') {
      this.statusBanner = {
        tone: 'warn',
        message: 'Initiate simulated dispatch first before stepping into remote media processing.',
      };
      return;
    }
    this.dataset.publicationRecords = this.dataset.publicationRecords.map((p) =>
      p.id === pub.id ? { ...p, executionState: 'processing' } : p,
    );
    this.statusBanner = {
      tone: 'info',
      message: `Step 15: Simulated remote media container processing active for ${pub.id} (publicationOutcome still "not-published").`,
    };
  }

  loadSyntheticPublicationReceipt(releaseRevisionId: string) {
    if (!this.guardWritable('recording simulated publication receipts')) return;
    const pub = this.workspacePublications.find(
      (p) => p.releasePackageRevisionRef === releaseRevisionId,
    );
    if (!pub || (pub.executionState !== 'dispatching' && pub.executionState !== 'processing')) {
      this.statusBanner = {
        tone: 'warn',
        message: 'Dispatch release in simulation before loading a synthetic publication receipt.',
      };
      return;
    }
    const receiptId = `RCPT-SYNTH-${pub.id}`;
    const receipt: PublicationReceipt = {
      id: receiptId,
      publicationRecordRef: pub.id,
      operationRef: pub.operationRef,
      attemptRef: pub.attemptRefs[0] ?? null,
      destinationChannelRef: pub.destinationChannelRef,
      kind: 'synthetic',
      externalPublicationId: `ext-demo-${releaseRevisionId.toLowerCase()}`,
      evidenceRefs: [`EV-SYNTH-${releaseRevisionId}`],
      summary:
        'Synthetic demonstration receipt (frontend simulation only; not a live platform confirmation).',
      observedAt: this.dataset.evaluationClockIso,
      origin: 'synthetic-fixture',
    };
    const nextReceipts = [...this.dataset.publicationReceipts, receipt];
    const updatedPub: PublicationRecord = {
      ...pub,
      externalPublicationId: receipt.externalPublicationId,
      externalUrl: `https://platform.demo/post/${receipt.externalPublicationId}`,
      receiptRefs: [...pub.receiptRefs, receipt.id],
      executionState: 'completed',
      publicationOutcome: 'published',
      publishedAt: this.dataset.evaluationClockIso,
      lastVerifiedAt: this.dataset.evaluationClockIso,
      verificationState: 'pending',
    };
    const derivedVerif = derivePublicationVerification({
      publication: updatedPub,
      receipts: nextReceipts,
    });
    this.dataset.publicationReceipts = nextReceipts;
    this.dataset.publicationRecords = this.dataset.publicationRecords.map((p) =>
      p.id === pub.id ? { ...updatedPub, verificationState: derivedVerif } : p,
    );
    this.statusBanner = {
      tone: 'ok',
      message: `Steps 16–17: Loaded synthetic fixture receipt ${receiptId} -> publicationOutcome="published", verificationState="${derivedVerif}" (simulation).`,
    };
  }

  // Section 15: Manual Publishing Passport Operations
  openOrCopyManualPassport(passportId: string) {
    if (!this.guardWritable('preparing manual publishing handoff')) return;
    const mp = this.workspaceManualPackages.find((m) => m.id === passportId);
    if (!mp) return;
    const transition = validatePublicationTransition({
      fromExecution: 'not-started',
      toExecution: 'completed',
      trigger: 'manual-package-opened-or-copied',
    });
    const missingLocalAsset = mp.assetRevisionRefs.some((ar) =>
      this.dataset.assets.some(
        (a) => (`${a.id}@${a.revisionId}` === ar || a.id === ar) && !a.localAssetAvailable,
      ),
    );
    if (missingLocalAsset) {
      this.statusBanner = {
        tone: 'block',
        message: `PARTIAL PREVIEW ONLY: Manual Passport ${mp.id} references an asset without a local binary (${mp.assetRevisionRefs.join(', ')}). Complete package export claim is blocked.`,
      };
      return;
    }
    this.dataset.manualPackages = this.dataset.manualPackages.map((m) =>
      m.id === mp.id && m.status === 'manual-ready' ? { ...m, status: 'handed-off' } : m,
    );
    this.statusBanner = {
      tone: 'info',
      message: `Prepared Manual Publishing Passport ${mp.id} metadata preview. (${transition.summary})`,
    };
  }

  reportManualPublicationUrl(passportId: string, externalUrl: string) {
    if (!this.guardWritable('recording manual publication evidence')) return;
    const mp = this.workspaceManualPackages.find((m) => m.id === passportId);
    if (!mp) return;
    if (!externalUrl.trim()) {
      this.statusBanner = {
        tone: 'warn',
        message: 'Enter the external post URL or ID after completing native platform upload.',
      };
      return;
    }
    const pubId = mp.publicationRecordRef ?? `PUB-MANUAL-${mp.id}`;
    const receiptId = `RCPT-USER-${mp.id}`;
    const receipt: PublicationReceipt = {
      id: receiptId,
      publicationRecordRef: pubId,
      operationRef: null,
      attemptRef: null,
      destinationChannelRef: mp.destinationChannelRef,
      kind: 'user-reported',
      externalPublicationId: externalUrl.trim(),
      evidenceRefs: [mp.id],
      summary: `User-reported external URL (${externalUrl.trim()}) — independent verification remains pending.`,
      observedAt: this.dataset.evaluationClockIso,
      origin: 'user-reported',
    };
    const manualPub: PublicationRecord = {
      id: pubId,
      workspaceId: mp.workspaceId,
      releasePackageRevisionRef: mp.releaseRevisionRef,
      destinationChannelRef: mp.destinationChannelRef,
      publicationIntentRef: `INTENT-MANUAL-${mp.id}`,
      operationRef: null,
      attemptRefs: [],
      providerIdempotencySupported: false,
      externalPublicationId: null,
      externalUrl: externalUrl.trim(),
      receiptRefs: [receiptId],
      executionState: 'completed',
      publicationOutcome: 'published',
      verificationState: 'user-reported',
      reconciliationState: 'not-required',
      publishedAt: this.dataset.evaluationClockIso,
      lastVerifiedAt: null,
      origin: 'user-reported',
    };

    this.dataset.publicationReceipts = [
      ...this.dataset.publicationReceipts.filter((r) => r.id !== receiptId),
      receipt,
    ];
    this.dataset.publicationRecords = [
      ...this.dataset.publicationRecords.filter((p) => p.id !== pubId),
      manualPub,
    ];
    this.dataset.manualPackages = this.dataset.manualPackages.map((m) =>
      m.id === mp.id
        ? {
            ...m,
            status: 'verification-pending',
            userReportedExternalUrl: externalUrl.trim(),
            reportedAt: this.dataset.evaluationClockIso,
            publicationRecordRef: pubId,
          }
        : m,
    );
    this.statusBanner = {
      tone: 'ok',
      message: `Recorded user-reported URL on ${mp.id} -> verificationState="user-reported", passport status="verification-pending" (not independently verified).`,
    };
  }

  // Section 32.3 Steps 19–20: Introduce upstream Story Revision v8 without mutating pinned v7 releases!
  introduceUpstreamStoryRevisionV8() {
    const st024 = this.dataset.stories.find((s) => s.id === 'ST-024');
    if (!st024) return;
    this.dataset.stories = this.dataset.stories.map((s) =>
      s.id === 'ST-024'
        ? {
            ...s,
            latestAvailableRevisionId: 'v8',
            latestAvailableRevisionLabel:
              'Approved Story Revision v8 (+Updated Checkpoint Diagram)',
            latestChangeSummary:
              'Added Section 4 Continuity Checkpoint diagram note; pinned v7 release packages remain intact and untouched.',
          }
        : s,
    );
    this.statusBanner = {
      tone: 'warn',
      message:
        'Steps 19–20: Upstream Story ST-024 advanced to v8. Pinned v7 releases were NOT silently replaced—inspect Release Blast Radius in Distribution.',
    };
  }

  // Section 17 & 32.4: Unknown-Outcome Retry Block & Reconciliation
  attemptRetryOnPublication(publicationId: string) {
    const pub = this.workspacePublications.find((p) => p.id === publicationId);
    if (!pub) return;
    const rec = this.workspaceReconciliations.find((r) => r.publicationRecordRef === pub.id);
    const check = evaluateRetryEligibility({
      publication: pub,
      reconciliationProposal: rec,
    });
    this.statusBanner = {
      tone: check.outcome === 'retry-blocked' ? 'block' : 'ok',
      message: check.summary,
    };
    return check;
  }

  proposeReconciliationAction(
    incidentId: string,
    action: ReconciliationProposal['proposedAction'],
    notes: string,
  ) {
    const inc = this.workspaceIncidents.find((i) => i.id === incidentId);
    if (!inc) return;
    const pub =
      this.workspacePublications.find((p) => inc.evidenceRefs.includes(p.id)) ??
      this.workspacePublications[0];
    if (!pub) return;

    this.captureDraftHistory();
    const existing = this.workspaceReconciliations.find((r) => r.incidentRef === inc.id);
    if (existing) {
      this.dataset.reconciliationProposals = this.dataset.reconciliationProposals.map((r) =>
        r.id === existing.id
          ? {
              ...r,
              proposedAction: action,
              notes: notes.trim() || r.notes,
              status: 'under-review',
            }
          : r,
      );
    } else {
      const created = buildReconciliationProposal({
        id: `REC-${this.dataset.reconciliationProposals.length + 1}`,
        workspaceId: this.activeWorkspaceId,
        incident: inc,
        publication: pub,
        proposedAction: action,
        notes: notes.trim() || 'Local reconciliation proposal (executes zero external API calls).',
      });
      this.dataset.reconciliationProposals = [...this.dataset.reconciliationProposals, created];
    }
    this.statusBanner = {
      tone: 'info',
      message: `Updated local reconciliation proposal (${action}) for ${inc.id}. Proposal never executes external operations.`,
    };
  }

  confirmUnknownOutcomeAsFailedWithEvidence(publicationId: string) {
    const pub = this.workspacePublications.find((p) => p.id === publicationId);
    if (!pub) return;
    this.dataset.publicationRecords = this.dataset.publicationRecords.map((p) =>
      p.id === pub.id
        ? {
            ...p,
            executionState: 'failed',
            publicationOutcome: 'failed-confirmed',
            verificationState: 'not-required',
            reconciliationState: 'resolved',
          }
        : p,
    );
    this.statusBanner = {
      tone: 'info',
      message: `Recorded authoritative failure confirmation for ${pub.id} (publicationOutcome="failed-confirmed"). Retry still requires explicit request-authorized-retry approval.`,
    };
  }

  updateRemoteDriftProposal(
    driftId: string,
    proposal: RemotePublicationDriftRecord['resolutionProposal'],
  ) {
    this.dataset.remoteDriftRecords = this.dataset.remoteDriftRecords.map((d) =>
      d.id === driftId ? { ...d, resolutionProposal: proposal } : d,
    );
    this.statusBanner = {
      tone: 'info',
      message: `Recorded local review decision "${proposal}" on ${driftId} without auto-overwriting external platform metadata.`,
    };
  }

  // Section 19–21: Community Drafts, Competitor Observations & Cross-Module Handoffs
  updateCommunityResponseDraft(interactionId: string, draftText: string) {
    this.captureDraftHistory();
    this.dataset.audienceInteractions = this.dataset.audienceInteractions.map((i) =>
      i.id === interactionId
        ? { ...i, responseDraftText: draftText, reviewStatus: 'under-review' }
        : i,
    );
    this.statusBanner = {
      tone: 'info',
      message: `Saved local human-reviewed response draft for ${interactionId} (auto-sending strictly prohibited).`,
    };
  }

  routeCommunityInteraction(interactionId: string) {
    const inter = this.workspaceInteractions.find((i) => i.id === interactionId);
    if (!inter) return;
    const dest = routeAudienceCategoryToDestination(inter.category);
    const check = validateCommunityHandoff({ interaction: inter, targetDestination: dest });
    if (check.outcome !== 'handoff-valid' || dest === 'Local Community Review') {
      this.statusBanner = { tone: 'warn', message: check.summary };
      return;
    }
    const handoff = buildCrossModuleHandoff({
      id: `HND-COMM-${inter.id}`,
      workspaceId: this.activeWorkspaceId,
      destinationModule: dest,
      sourceEntityRef: inter.id,
      title: `Community ${inter.category} -> ${dest}`,
      payloadSummary: `${inter.redactedExcerpt} (Single comment != aggregate audience fact)`,
      createdAt: this.dataset.evaluationClockIso,
    });
    this.dataset.handoffPreviews = [
      handoff,
      ...this.dataset.handoffPreviews.filter((h) => h.id !== handoff.id),
    ];
    this.dataset.audienceInteractions = this.dataset.audienceInteractions.map((i) =>
      i.id === inter.id
        ? {
            ...i,
            reviewStatus: 'handoff-proposed',
            handoffProposalRefs: [...new Set([...i.handoffProposalRefs, handoff.id])],
          }
        : i,
    );
    this.statusBanner = {
      tone: 'ok',
      message: `Staged cross-module handoff preview ${handoff.id} to ${dest}.`,
    };
  }

  addPublicCompetitorObservation(input: {
    competitorRef: string;
    category: CompetitorObservation['category'];
    observation: string;
    publicSourceUrl: string;
    privateMetricClaimAttempted?: string;
  }) {
    const candidate: CompetitorObservation = {
      id: `COBS-LOCAL-${this.dataset.competitorObservations.length + 1}`,
      workspaceId: this.activeWorkspaceId,
      competitorRef: input.competitorRef,
      category: input.category,
      observation: input.observation.trim(),
      publicSourceRefs: input.publicSourceUrl.trim() ? [input.publicSourceUrl.trim()] : [],
      metricSnapshotRefs: [],
      publicViewCountObserved: null,
      privateMetricClaimAttempted: input.privateMetricClaimAttempted ?? null,
      limitations: [
        'Publicly documented observation only; private CTR/retention/revenue unavailable.',
      ],
      recommendedHandoffTargets: ['Analyze → Opportunities', 'Strategy'],
      observedAt: this.dataset.evaluationClockIso,
      reviewStatus: 'unreviewed',
      origin: 'user-reported',
    };
    const check = validateCompetitorObservation({
      observation: candidate,
      clockIso: this.dataset.evaluationClockIso,
    });
    if (check.outcome === 'blocked-private-or-unsourced') {
      this.statusBanner = {
        tone: 'block',
        message: check.summary,
      };
      return check;
    }
    this.dataset.competitorObservations = [candidate, ...this.dataset.competitorObservations];
    this.statusBanner = {
      tone: 'ok',
      message: `Recorded public-source-linked competitor observation ${candidate.id}.`,
    };
    return check;
  }

  stageCrossModuleHandoffPreview(
    destinationModule: CrossModuleHandoffPreview['destinationModule'],
    sourceEntityRef: string,
    title: string,
    payloadSummary: string,
  ) {
    const id = `HND-CHN-${this.dataset.handoffPreviews.length + 1}`;
    const preview = buildCrossModuleHandoff({
      id,
      workspaceId: this.activeWorkspaceId,
      destinationModule,
      sourceEntityRef,
      title,
      payloadSummary,
      createdAt: this.dataset.evaluationClockIso,
    });
    this.dataset.handoffPreviews = [preview, ...this.dataset.handoffPreviews];
    this.statusBanner = {
      tone: 'ok',
      message: `Staged UI-only handoff preview ${id} -> ${destinationModule} (human review required).`,
    };
  }

  // -------------------------------------------------------------------------
  // Connected Channels V28 Derived Projections & Actions
  // -------------------------------------------------------------------------

  v28VisibleDestinations = $derived(
    deriveVisibleDestinations({
      workspaceId: this.activeWorkspaceId,
      destinations: this.dataset.v28Connected.destinations,
      bindings: this.dataset.v28Connected.workspaceBindings,
      includeUnassigned: this.v28ShowUnassigned,
    }),
  );

  v28DestinationRows = $derived(
    this.v28VisibleDestinations.map((dest) => {
      const binding = this.dataset.v28Connected.workspaceBindings.find(
        (b) => b.workspaceId === this.activeWorkspaceId && b.destinationRef === dest.id,
      );
      const links = this.dataset.v28Connected.connectionLinks.filter(
        (l) => l.destinationRef === dest.id,
      );
      const primaryLink = links.find((l) => l.isPrimaryRoute) ?? links[0];
      const connection = primaryLink
        ? this.dataset.v28Connected.connections.find((c) => c.id === primaryLink.connectionRef)
        : undefined;
      const grant = primaryLink
        ? this.dataset.v28Connected.grants.find(
            (g) =>
              g.connectionRef === primaryLink.connectionRef && primaryLink.grantRefs.includes(g.id),
          )
        : undefined;
      const credential = connection
        ? this.dataset.v28Connected.credentialProjections.find(
            (cr) => cr.connectionRef === connection.id,
          )
        : undefined;
      const adapter = connection
        ? this.dataset.adapters.find((a) => a.adapterId === connection.adapterRevisionRef)
        : undefined;
      const identity = connection?.externalIdentityRef
        ? this.dataset.v28Connected.externalIdentities.find(
            (i) => i.id === connection.externalIdentityRef,
          )
        : undefined;

      const permissionsByOp = new Map<
        ChannelOperation,
        ReturnType<typeof resolveEffectivePermission>
      >();
      for (const op of ALL_CHANNEL_OPERATIONS) {
        const snap = this.dataset.v28Connected.currentSnapshots.find(
          (s) =>
            s.destinationRef === dest.id &&
            s.operation === op &&
            (s.connectionRef === (connection?.id ?? null) || s.connectionRef === null),
        );
        permissionsByOp.set(
          op,
          resolveEffectivePermission({
            workspaceId: this.activeWorkspaceId,
            destination: dest,
            operation: op,
            connection,
            link: primaryLink,
            grant,
            credential,
            adapter,
            snapshot: snap,
            evidenceRecords: this.dataset.v28Connected.capabilityEvidence,
            bindings: this.dataset.v28Connected.workspaceBindings,
            clockIso: this.dataset.evaluationClockIso,
          }),
        );
      }

      const pubSnap = this.dataset.v28Connected.currentSnapshots.find(
        (s) =>
          s.destinationRef === dest.id &&
          s.operation === 'publish' &&
          (s.connectionRef === (connection?.id ?? null) || s.connectionRef === null),
      );
      const pubPerm = permissionsByOp.get('publish')!;
      const directElig = resolveDirectEligibility({
        workspaceId: this.activeWorkspaceId,
        destination: dest,
        publishPermission: pubPerm,
        snapshot: pubSnap,
        binding,
        clockIso: this.dataset.evaluationClockIso,
      });
      const assistedElig = resolveAssistedEligibility({
        workspaceId: this.activeWorkspaceId,
        destination: dest,
        snapshot: pubSnap,
        binding,
        clockIso: this.dataset.evaluationClockIso,
      });
      const manualElig = resolveManualEligibility({
        workspaceId: this.activeWorkspaceId,
        destination: dest,
        snapshot: pubSnap,
        binding,
        clockIso: this.dataset.evaluationClockIso,
      });
      const deliveryMap = new Map([
        ['direct' as const, directElig],
        ['assisted' as const, assistedElig],
        ['manual' as const, manualElig],
      ]);

      const health = deriveConnectionHealth({
        workspaceId: this.activeWorkspaceId,
        destination: dest,
        selectedOperation: this.selectedOperation,
        connection,
        credential,
        binding,
        permissionsByOperation: permissionsByOp,
        deliveryByMode: deliveryMap,
        latestSnapshotObservedAt: pubSnap?.observedAt ?? null,
      });

      return {
        destination: dest,
        binding,
        links,
        primaryLink,
        connection,
        grant,
        credential,
        adapter,
        identity,
        pubSnap,
        permissionsByOp,
        deliveryEligibilities: [directElig, assistedElig, manualElig] as const,
        health,
      };
    }),
  );

  v28FilteredRows = $derived(
    this.v28DestinationRows.filter((row) => {
      const q = this.searchQuery.trim().toLowerCase();
      if (this.platformFilter !== 'all' && row.destination.platformRef !== this.platformFilter) {
        return false;
      }
      if (
        this.deliveryModeFilter !== 'all' &&
        row.destination.preferredDeliveryMode !== this.deliveryModeFilter
      ) {
        return false;
      }
      if (
        this.v28LifecycleFilter !== 'all' &&
        (row.connection?.lifecycle ?? 'not-connected') !== this.v28LifecycleFilter
      ) {
        return false;
      }
      if (
        this.v28IdentityFilter !== 'all' &&
        row.destination.identityStatus !== this.v28IdentityFilter
      ) {
        return false;
      }
      if (
        this.v28FreshnessFilter !== 'all' &&
        row.health.dimensions.evidenceFreshness !== this.v28FreshnessFilter
      ) {
        return false;
      }
      if (q) {
        const hay =
          `${row.destination.v28Code} ${row.destination.displayName} ${row.destination.handle ?? ''} ${row.destination.externalDestinationId ?? ''} ${row.destination.platformRef}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }),
  );

  v28RegistryCounts = $derived({
    registered: this.v28DestinationRows.length,
    simulatedConnected: this.v28DestinationRows.filter(
      (r) => r.connection?.lifecycle === 'connected',
    ).length,
    manualOnly: this.v28DestinationRows.filter(
      (r) => r.destination.preferredDeliveryMode === 'manual',
    ).length,
    revalidationRequired: this.v28DestinationRows.filter(
      (r) =>
        r.health.category === 'revalidation-required' ||
        r.connection?.lifecycle === 'expired' ||
        r.connection?.lifecycle === 'revalidation-required',
    ).length,
    identityMismatch: this.v28DestinationRows.filter(
      (r) => r.destination.identityStatus === 'mismatch',
    ).length,
    staleEvidence: this.v28DestinationRows.filter(
      (r) =>
        r.health.dimensions.evidenceFreshness === 'stale' ||
        r.health.dimensions.evidenceFreshness === 'expired',
    ).length,
  });

  v28SelectedRow = $derived(
    this.v28DestinationRows.find((r) => r.destination.id === this.selectedChannelId) ??
      this.v28DestinationRows[0],
  );

  v28SelectedEligibleRoutes = $derived(
    this.v28SelectedRow
      ? deriveEligibleConnectionRoutes({
          workspaceId: this.activeWorkspaceId,
          destination: this.v28SelectedRow.destination,
          operation: this.selectedOperation,
          connections: this.dataset.v28Connected.connections,
          links: this.dataset.v28Connected.connectionLinks,
          grants: this.dataset.v28Connected.grants,
          credentials: this.dataset.v28Connected.credentialProjections,
          adapters: this.dataset.adapters,
          snapshots: this.dataset.v28Connected.currentSnapshots,
          evidenceRecords: this.dataset.v28Connected.capabilityEvidence,
          bindings: this.dataset.v28Connected.workspaceBindings,
          clockIso: this.dataset.evaluationClockIso,
        })
      : [],
  );

  v28SelectedOpPermission = $derived.by(() => {
    if (!this.v28SelectedRow) return undefined;
    if (this.v28SelectedConnectionRouteId) {
      const routeMatch = this.v28SelectedEligibleRoutes.find(
        (r) => r.connection.id === this.v28SelectedConnectionRouteId,
      );
      if (routeMatch) return routeMatch.permission;
    }
    return this.v28SelectedRow.permissionsByOp.get(this.selectedOperation);
  });

  v28SelectedEvidenceConflict = $derived(
    this.v28SelectedRow
      ? normalizeCapabilityEvidence({
          destinationRef: this.v28SelectedRow.destination.id,
          operation: this.selectedOperation,
          evidenceRecords: this.dataset.v28Connected.capabilityEvidence,
        })
      : undefined,
  );

  v28SelectedScopeDiff = $derived(
    this.v28SelectedRow
      ? comparePermissionScopes({
          connectionRef: this.v28SelectedRow.connection?.id ?? 'no-connection',
          destinationRef: this.v28SelectedRow.destination.id,
          grant: this.v28SelectedRow.grant,
          snapshots: this.dataset.v28Connected.currentSnapshots,
          binding: this.v28SelectedRow.binding,
          activeRequiredOperations: this.v28SelectedRow.binding?.allowedOperations ?? ['publish'],
        })
      : undefined,
  );

  v28CapabilityDrifts = $derived(
    detectV28CapabilityDrift({
      historicalSnapshots: this.dataset.v28Connected.historicalSnapshots,
      currentSnapshots: this.dataset.v28Connected.currentSnapshots,
      clockIso: this.dataset.evaluationClockIso,
    }).filter((d) => this.v28DestinationRows.some((r) => r.destination.id === d.destinationRef)),
  );

  v28TopologyGraph = $derived(
    deriveAccountTopology({
      activeWorkspaceId: this.activeWorkspaceId,
      mode: this.v28TopologyMode,
      destinations: this.dataset.v28Connected.destinations,
      identities: this.dataset.v28Connected.externalIdentities,
      connections: this.dataset.v28Connected.connections,
      links: this.dataset.v28Connected.connectionLinks,
      grants: this.dataset.v28Connected.grants,
      bindings: this.dataset.v28Connected.workspaceBindings,
      adapters: this.dataset.adapters,
    }),
  );

  v28DataCollectionMap = $derived(
    this.v28SelectedRow
      ? deriveDataCollectionAvailability({
          destination: this.v28SelectedRow.destination,
          connection: this.v28SelectedRow.connection,
          permissionsByOperation: this.v28SelectedRow.permissionsByOp,
        })
      : [],
  );

  v28ConnectionTests = $derived(
    this.v28SelectedRow
      ? runConnectionTestLab({
          workspaceId: this.activeWorkspaceId,
          destination: this.v28SelectedRow.destination,
          allDestinations: this.dataset.v28Connected.destinations,
          connection: this.v28SelectedRow.connection,
          link: this.v28SelectedRow.primaryLink,
          grant: this.v28SelectedRow.grant,
          adapter: this.v28SelectedRow.adapter,
          binding: this.v28SelectedRow.binding,
          snapshots: this.dataset.v28Connected.currentSnapshots,
          publishPermission: this.v28SelectedRow.permissionsByOp.get('publish')!,
          deliveryEligibilities: this.v28SelectedRow.deliveryEligibilities,
          clockIso: this.dataset.evaluationClockIso,
        })
      : [],
  );

  v28MigrationPreview = $derived.by(() => {
    if (!this.v28SelectedRow || this.v28SelectedRow.links.length < 2) return undefined;
    const fromConn = this.dataset.v28Connected.connections.find(
      (c) => c.id === this.v28SelectedRow!.links[0].connectionRef,
    );
    const toConn = this.dataset.v28Connected.connections.find(
      (c) => c.id === this.v28SelectedRow!.links[1].connectionRef,
    );
    if (!fromConn || !toConn) return undefined;
    const fromGrant = this.dataset.v28Connected.grants.find((g) => g.connectionRef === fromConn.id);
    const toGrant = this.dataset.v28Connected.grants.find((g) => g.connectionRef === toConn.id);
    return validateAdapterMigration({
      destination: this.v28SelectedRow.destination,
      candidateDestinationExternalId: this.v28SelectedRow.destination.externalDestinationId,
      fromConnection: fromConn,
      toConnection: toConn,
      fromGrant,
      toGrant,
      releases: this.workspaceReleases,
      publications: this.workspacePublications,
    });
  });

  v28DefaultImpactReport = $derived(
    this.v28ActiveImpactReport ??
      (this.v28SelectedRow
        ? calculateConnectionImpact({
            workspaceId: this.activeWorkspaceId,
            triggerKind: 'permission-loss',
            triggerRef: this.v28SelectedRow.connection?.id ?? this.v28SelectedRow.destination.id,
            connectionRef: this.v28SelectedRow.connection?.id ?? null,
            targetDestinationRefs: [this.v28SelectedRow.destination.id],
            lostOperations: [this.selectedOperation],
            links: this.dataset.v28Connected.connectionLinks,
            connections: this.dataset.v28Connected.connections,
            bindings: this.dataset.v28Connected.workspaceBindings,
            variants: this.workspaceVariants,
            releases: this.workspaceReleases,
            calendarEvents: this.dataset.calendarEvents,
            interactions: this.workspaceInteractions,
            publications: this.workspacePublications,
            clockIso: this.dataset.evaluationClockIso,
          })
        : undefined),
  );

  // 10-Step Intelligent Connection Wizard Operations (Section 10)
  openV28ConnectionWizard(reconnectingDestinationId: string | null = null) {
    if (this.v28SavedIncompleteWizardDraft && !reconnectingDestinationId) {
      this.v28WizardDraft = clonePlain(this.v28SavedIncompleteWizardDraft);
    } else {
      const targetDest = reconnectingDestinationId
        ? this.dataset.v28Connected.destinations.find((d) => d.id === reconnectingDestinationId)
        : undefined;
      this.v28WizardDraft = {
        ...createInitialWizardDraft(this.activeWorkspaceId),
        platformRef: targetDest?.platformRef ?? 'youtube',
        reconnectingExistingDestinationId: reconnectingDestinationId,
      };
    }
    this.v28Mode = 'wizard';
  }

  advanceV28WizardStep() {
    const w = this.v28WizardDraft;
    if (w.step === 2 && w.requestedOperations.length === 0 && !w.includeManualPackagePrep) {
      this.statusBanner = {
        tone: 'warn',
        message:
          'Wizard Step 2: Select at least one intended operation or Manual Package Preparation.',
      };
      return;
    }
    if (
      w.step === 5 &&
      w.method !== 'manual' &&
      (w.simulatedAuthOutcome === 'denied' || w.simulatedAuthOutcome === 'cancelled')
    ) {
      this.statusBanner = {
        tone: 'block',
        message: `Wizard Step 5: Simulated authorization "${w.simulatedAuthOutcome}" prevents advancing to destination discovery without altering established connections.`,
      };
      return;
    }
    if (w.step === 5) {
      const discovered = this.dataset.v28Connected.wizardDiscoveryCatalog.filter(
        (c) => c.platformRef === w.platformRef,
      );
      this.v28WizardDraft.discoveredCandidates = discovered;
      if (
        discovered.length > 0 &&
        !discovered.some((c) => c.candidateId === w.selectedCandidateId)
      ) {
        this.v28WizardDraft.selectedCandidateId = discovered[0].candidateId;
      }
    }
    if (w.step < 10) {
      this.v28WizardDraft.step = (w.step + 1) as ConnectionWizardDraftState['step'];
      this.v28SavedIncompleteWizardDraft = clonePlain(this.v28WizardDraft);
    }
  }

  backV28WizardStep() {
    if (this.v28WizardDraft.step > 1) {
      this.v28WizardDraft.step = (this.v28WizardDraft.step -
        1) as ConnectionWizardDraftState['step'];
    }
  }

  cancelV28Wizard(saveDraftForRecovery = true) {
    this.v28SavedIncompleteWizardDraft = saveDraftForRecovery
      ? clonePlain(this.v28WizardDraft)
      : null;
    this.v28WizardDraft = createInitialWizardDraft(this.activeWorkspaceId);
    this.v28Mode = 'registry';
    this.statusBanner = {
      tone: 'info',
      message: saveDraftForRecovery
        ? 'Cancelled Connection Wizard without inserting partial registry records (session draft saved for recovery).'
        : 'Discarded Connection Wizard draft with zero partial records inserted.',
    };
  }

  commitV28WizardRegistration() {
    const w = this.v28WizardDraft;
    if (w.step !== 10) {
      this.statusBanner = {
        tone: 'warn',
        message: 'Complete all 10 Connection Wizard steps before final local registration.',
      };
      return;
    }

    const isManual = w.method === 'manual';
    const candidate = isManual
      ? null
      : (w.discoveredCandidates.find((c) => c.candidateId === w.selectedCandidateId) ??
        this.dataset.v28Connected.wizardDiscoveryCatalog.find(
          (c) => c.candidateId === w.selectedCandidateId,
        ) ??
        null);

    // Scenario C / Step 7: Reconnecting existing destination -> run Destination Identity Guard!
    if (w.reconnectingExistingDestinationId) {
      const existing = this.dataset.v28Connected.destinations.find(
        (d) => d.id === w.reconnectingExistingDestinationId,
      );
      if (existing) {
        const proposal = buildConnectionRecoveryProposal({
          id: `REC-WIZ-${Date.now().toString().slice(-4)}`,
          destination: existing,
          connectionRef: null,
          action: 'reauthorize-preview',
          requestedScopeRefs: w.requestedOperations.map((op) => `${w.platformRef}.${op}.sim`),
          currentlyGrantedScopeRefs: [],
          discoveredExternalId: candidate?.externalDestinationId ?? null,
          impactReportRef: null,
        });
        this.captureDraftHistory();
        this.dataset.v28Connected.recoveryProposals = [
          proposal,
          ...this.dataset.v28Connected.recoveryProposals,
        ];
        if (proposal.identityCheck.outcome === 'blocked-identity-mismatch') {
          this.statusBanner = {
            tone: 'block',
            message: proposal.identityCheck.explanation,
          };
          this.v28Mode = 'impact';
          return;
        }
      }
    }

    const dup = detectDuplicateDestination({
      candidate: {
        label: isManual ? w.manualCustomName : (candidate?.displayName ?? 'Discovered Channel'),
        platformRef: w.platformRef,
        identifierNamespace: isManual ? null : (candidate?.identifierNamespace ?? null),
        externalDestinationId: isManual ? null : (candidate?.externalDestinationId ?? null),
        handle: isManual ? w.manualCustomHandle : (candidate?.handle ?? null),
      },
      existingDestinations: this.dataset.v28Connected.destinations,
    });

    if (dup.classification === 'confirmed-duplicate') {
      this.statusBanner = {
        tone: 'block',
        message: `DUPLICATE DESTINATION BLOCKED: ${dup.explanation}`,
      };
      return;
    }

    const num = this.dataset.v28Connected.destinations.length + 1;
    const v28Code = `CH-${String(num).padStart(3, '0')}`;
    const destId = `CHN-V28-${String(num).padStart(3, '0')}`;
    const connId = `CN-V28-${String(num).padStart(3, '0')}`;
    const grantId = `GRT-V28-${String(num).padStart(3, '0')}`;
    const bindId = `WB-V28-${String(num).padStart(3, '0')}`;

    const newV28Dest: V28ChannelDestination = {
      id: destId,
      v28Code,
      platformRef: w.platformRef,
      externalDestinationId: isManual ? null : (candidate?.externalDestinationId ?? null),
      identifierNamespace: isManual ? null : (candidate?.identifierNamespace ?? null),
      displayName: isManual
        ? w.manualCustomName.trim() || `${w.platformRef} Manual Channel`
        : (candidate?.displayName ?? `${w.platformRef} Channel`),
      handle: isManual ? w.manualCustomHandle.trim() || '@manual' : (candidate?.handle ?? '@sim'),
      accountTypeRef: isManual
        ? 'Manual Registered Destination (No OAuth)'
        : (candidate?.accountType ?? 'Simulated Connected Destination'),
      preferredDeliveryMode: isManual ? 'manual' : 'direct',
      identityStatus: isManual ? 'unverified' : 'verified',
      identityEvidenceRefs: [`EV-WIZ-${v28Code}`],
      registrationStatus: 'active',
      registeredAt: this.dataset.evaluationClockIso,
      lastIdentityCheckAt: isManual ? null : this.dataset.evaluationClockIso,
      origin: isManual ? 'user-reported' : 'synthetic-fixture',
    };

    // Keep V27 destinations array synchronized so Distribution & Publishing immediately see the registered destination!
    this.createLocalChannelFixture({
      platformRef: w.platformRef,
      accountName: `${newV28Dest.displayName} Account`,
      channelName: newV28Dest.displayName,
      handleLabel: newV28Dest.handle ?? '@local',
      deliveryMode: isManual ? 'manual' : 'direct',
    });
    // Align last inserted V27 destination ID with destId so one canonical ID spans V27 + V28
    const lastV27 = this.dataset.destinations.at(-1);
    if (lastV27) {
      this.dataset.destinations = this.dataset.destinations.map((d) =>
        d.id === lastV27.id ? { ...d, id: destId } : d,
      );
      this.dataset.accounts = this.dataset.accounts.map((a) =>
        a.channelRefs.includes(lastV27.id) ? { ...a, channelRefs: [destId] } : a,
      );
      this.dataset.capabilitySnapshots = this.dataset.capabilitySnapshots.map((s) =>
        s.channelRef === lastV27.id ? { ...s, channelRef: destId } : s,
      );
    }

    this.dataset.v28Connected.destinations = [
      ...this.dataset.v28Connected.destinations,
      newV28Dest,
    ];
    this.dataset.v28Connected.connections = [
      ...this.dataset.v28Connected.connections,
      {
        id: connId,
        platformRef: w.platformRef,
        externalIdentityRef: isManual ? null : 'ID-GOOGLE-01',
        adapterRevisionRef: isManual ? 'ADP-MOCK-MANUAL-PASSPORT-V27' : 'ADP-MOCK-NATIVE-V27',
        method: w.method,
        lifecycle: isManual ? 'not-connected' : 'connected',
        lastTransientAttempt: w.simulatedAuthOutcome,
        credentialStatusRef: `CRED-${connId}`,
        createdAt: this.dataset.evaluationClockIso,
        lastVerifiedAt: isManual ? null : this.dataset.evaluationClockIso,
        origin: isManual ? 'user-reported' : 'synthetic-fixture',
      },
    ];
    this.dataset.v28Connected.credentialProjections = [
      ...this.dataset.v28Connected.credentialProjections,
      {
        id: `CRED-${connId}`,
        connectionRef: connId,
        state: isManual ? 'not-required' : 'valid',
        checkedAt: this.dataset.evaluationClockIso,
        expiresAt: null,
        origin: 'synthetic-fixture',
      },
    ];
    if (!isManual) {
      this.dataset.v28Connected.grants = [
        ...this.dataset.v28Connected.grants,
        {
          id: grantId,
          connectionRef: connId,
          platformRef: w.platformRef,
          requestedScopeRefs: w.requestedOperations.map((op) => `${w.platformRef}.${op}.sim`),
          grantedScopeRefs:
            w.simulatedAuthOutcome === 'partially-granted'
              ? w.requestedOperations.slice(0, 1).map((op) => `${w.platformRef}.${op}.sim`)
              : w.requestedOperations.map((op) => `${w.platformRef}.${op}.sim`),
          evidenceRefs: [`EV-WIZ-${v28Code}`],
          status: w.simulatedAuthOutcome === 'partially-granted' ? 'partial' : 'granted',
          observedAt: this.dataset.evaluationClockIso,
          expiresAt: null,
          origin: 'synthetic-fixture',
        },
      ];
    }
    this.dataset.v28Connected.connectionLinks = [
      ...this.dataset.v28Connected.connectionLinks,
      {
        id: `LINK-${connId}-${v28Code}`,
        connectionRef: connId,
        destinationRef: destId,
        destinationRole: isManual ? 'Manual Creator' : 'Verified Publisher',
        grantRefs: isManual ? [] : [grantId],
        isPrimaryRoute: true,
        evidenceRefs: [`EV-WIZ-${v28Code}`],
        status: isManual ? 'unverified' : 'active',
        observedAt: this.dataset.evaluationClockIso,
      },
    ];
    this.captureDraftHistory();
    this.dataset.v28Connected.workspaceBindings = [
      ...this.dataset.v28Connected.workspaceBindings,
      {
        id: bindId,
        workspaceId: w.targetWorkspaceId,
        destinationRef: destId,
        sharingPolicy: w.sharingPolicy,
        accessLevel: w.accessLevel,
        allowedOperations: w.requestedOperations,
        allowedDeliveryModes: isManual ? ['manual'] : ['direct', 'manual'],
        policyRef: 'GOV-POL-CHANNELS-V2',
        status: 'active',
        reviewEvidenceRefs: [`REV-${bindId}`],
        revision: 1,
        createdAt: this.dataset.evaluationClockIso,
      },
    ];

    const newSnaps: V28CapabilitySnapshot[] = ALL_CHANNEL_OPERATIONS.map((op) => {
      const requested = w.requestedOperations.includes(op);
      const granted =
        !isManual &&
        requested &&
        (w.simulatedAuthOutcome !== 'partially-granted' || op === w.requestedOperations[0]);
      return {
        id: `V28SNAP-${v28Code}-${op.toUpperCase()}`,
        platformRef: w.platformRef,
        destinationRef: destId,
        connectionRef: connId,
        operation: op,
        technicalAvailability: isManual ? 'unsupported' : requested ? 'supported' : 'unsupported',
        grantStatus: granted ? 'granted' : 'not-granted',
        applicationEntitlement: isManual ? 'review-required' : 'entitled',
        quotaState: 'within-quota',
        requiredScopeRefs: isManual ? [] : [`${w.platformRef}.${op}.sim`],
        effectivePermissionRefs: granted ? [`${w.platformRef}.${op}.sim`] : [],
        restrictionRefs: isManual ? ['MANUAL_PASSPORT_ONLY'] : [],
        applicableFormatRefs: [],
        supportedDeliveryModes: granted ? ['direct', 'manual'] : ['manual'],
        supportsManualPackagePrep: w.includeManualPackagePrep,
        supportsReportImport: true,
        supportsNativeExternalScheduling: !isManual && op === 'schedule',
        evidenceRefs: [`EV-WIZ-${v28Code}`],
        adapterRevisionRef: isManual ? 'ADP-MOCK-MANUAL-PASSPORT-V27' : 'ADP-MOCK-NATIVE-V27',
        requirementsRevisionRef: null,
        observedAt: this.dataset.evaluationClockIso,
        expiresAt: null,
        revision: 1,
        immutableFrozen: true,
        origin: isManual ? 'user-reported' : 'synthetic-fixture',
      };
    });
    this.dataset.v28Connected.currentSnapshots = [
      ...this.dataset.v28Connected.currentSnapshots,
      ...newSnaps,
    ];

    this.selectedChannelId = destId;
    this.v28SavedIncompleteWizardDraft = null;
    this.v28WizardDraft = createInitialWizardDraft(this.activeWorkspaceId);
    this.v28Mode = 'registry';
    this.statusBanner = {
      tone: 'ok',
      message: `Registered ${v28Code} (${newV28Dest.displayName}) in ${w.targetWorkspaceId} (${isManual ? 'Manual-only, unverified external ID' : 'Simulated connection'}). Zero credentials collected.`,
    };
  }

  // Section 36 End-to-End Scenarios A–E Interactive Actions
  runV28ScenarioA_ExpireAndRecoverYouTubePublish() {
    this.selectedChannelId = 'CHN-YT-MAIN';
    this.selectedOperation = 'publish';
    const curPub = this.dataset.v28Connected.currentSnapshots.find(
      (s) =>
        s.destinationRef === 'CHN-YT-MAIN' &&
        s.operation === 'publish' &&
        s.connectionRef === 'CN-001-NATIVE',
    );
    const dest = this.dataset.v28Connected.destinations.find((d) => d.id === 'CHN-YT-MAIN');
    if (!curPub || !dest) return;

    // Step 14–16: Archive current snapshot into historicalSnapshots, create new immutable rev+1 snapshot after revalidating same identity UC9K4vE2m8zQ7aT1pHf6nDg
    const expiredSnap: V28CapabilitySnapshot = {
      ...curPub,
      id: `${curPub.id}-EXP-HIST`,
      grantStatus: 'not-granted',
      effectivePermissionRefs: [],
      expiresAt: '2026-12-10T00:00:00Z',
    };
    const recoveredSnap: V28CapabilitySnapshot = {
      ...curPub,
      id: `V28SNAP-CH001-NATIVE-PUBLISH-R${curPub.revision + 1}`,
      revision: curPub.revision + 1,
      observedAt: this.dataset.evaluationClockIso,
      expiresAt: '2027-02-13T18:00:00Z',
    };

    this.dataset.v28Connected.historicalSnapshots = [
      expiredSnap,
      ...this.dataset.v28Connected.historicalSnapshots.filter((h) => h.id !== expiredSnap.id),
    ];
    this.dataset.v28Connected.currentSnapshots = this.dataset.v28Connected.currentSnapshots.map(
      (s) => (s.id === curPub.id ? recoveredSnap : s),
    );

    const impact = calculateConnectionImpact({
      workspaceId: this.activeWorkspaceId,
      triggerKind: 'permission-loss',
      triggerRef: 'CN-001-NATIVE',
      connectionRef: 'CN-001-NATIVE',
      targetDestinationRefs: ['CHN-YT-MAIN'],
      lostOperations: ['publish'],
      links: this.dataset.v28Connected.connectionLinks,
      connections: this.dataset.v28Connected.connections,
      bindings: this.dataset.v28Connected.workspaceBindings,
      variants: this.workspaceVariants,
      releases: this.workspaceReleases,
      calendarEvents: this.dataset.calendarEvents,
      interactions: this.workspaceInteractions,
      publications: this.workspacePublications,
      clockIso: this.dataset.evaluationClockIso,
    });
    this.v28ActiveImpactReport = impact;

    const recovery = buildConnectionRecoveryProposal({
      id: `REC-SCENARIO-A-R${recoveredSnap.revision}`,
      destination: dest,
      connectionRef: 'CN-001-NATIVE',
      action: 'reauthorize-preview',
      requestedScopeRefs: ['yt.upload.sim', 'yt.schedule.sim', 'yt.analytics.readonly.sim'],
      currentlyGrantedScopeRefs: ['yt.upload.sim', 'yt.schedule.sim', 'yt.analytics.readonly.sim'],
      discoveredExternalId: 'UC9K4vE2m8zQ7aT1pHf6nDg',
      impactReportRef: impact.id,
    });
    this.captureDraftHistory();
    this.dataset.v28Connected.recoveryProposals = [
      recovery,
      ...this.dataset.v28Connected.recoveryProposals,
    ];
    this.stageCrossModuleHandoffPreview(
      'Channels → Operations',
      recovery.id,
      `Scenario A Recovery Handoff: CH-001 Snapshot rev ${recoveredSnap.revision} Revalidated`,
      'Verified identical external ID UC9K4vE2m8zQ7aT1pHf6nDg and issued immutable capability snapshot. Blocked/scheduled releases do NOT auto-resume without Publishing revalidation.',
    );
    this.v28Mode = 'impact';
    this.statusBanner = {
      tone: 'ok',
      message: `Scenario A Complete: Simulated CH-001 permission expiry -> impact analysis -> verified identical ID UC9K4vE2m8zQ7aT1pHf6nDg -> created immutable snapshot rev ${recoveredSnap.revision} (resumesBlockedExecutionAutomatically: false).`,
    };
  }

  runV28ScenarioB_IgGranularReplyLoss() {
    this.selectedChannelId = 'CHN-IG-REELS';
    this.selectedOperation = 'reply';
    this.v28ActiveImpactReport = calculateConnectionImpact({
      workspaceId: this.activeWorkspaceId,
      triggerKind: 'permission-loss',
      triggerRef: 'GRT-META-SUITE-01-NO-REPLY',
      connectionRef: 'CN-002-META',
      targetDestinationRefs: ['CHN-IG-REELS'],
      lostOperations: ['reply'],
      links: this.dataset.v28Connected.connectionLinks,
      connections: this.dataset.v28Connected.connections,
      bindings: this.dataset.v28Connected.workspaceBindings,
      variants: this.workspaceVariants,
      releases: this.workspaceReleases,
      calendarEvents: this.dataset.calendarEvents,
      interactions: this.workspaceInteractions,
      publications: this.workspacePublications,
      clockIso: this.dataset.evaluationClockIso,
    });
    this.v28Mode = 'impact';
    this.statusBanner = {
      tone: 'info',
      message:
        'Scenario B (Granular Permission Loss): CH-002 Instagram lacks reply grant -> reply blocked, community replies require review, while publish & read-analytics remain available and 0 unrelated releases are suspended.',
    };
  }

  runV28ScenarioC_WrongAccountReconnection() {
    this.selectedChannelId = 'CHN-YT-MAIN';
    const dest = this.dataset.v28Connected.destinations.find((d) => d.id === 'CHN-YT-MAIN');
    if (!dest) return;
    const rejected = buildConnectionRecoveryProposal({
      id: 'REC-SCENARIO-C-MISMATCH',
      destination: dest,
      connectionRef: 'CN-001-NATIVE',
      action: 'reauthorize-preview',
      requestedScopeRefs: ['yt.upload.sim'],
      currentlyGrantedScopeRefs: ['yt.upload.sim'],
      discoveredExternalId: 'UC999WRONGACCOUNTID0001',
      impactReportRef: null,
    });
    this.captureDraftHistory();
    this.dataset.v28Connected.recoveryProposals = [
      rejected,
      ...this.dataset.v28Connected.recoveryProposals.filter((r) => r.id !== rejected.id),
    ];
    this.v28Mode = 'impact';
    this.statusBanner = {
      tone: 'block',
      message: rejected.identityCheck.explanation,
    };
  }

  runV28ScenarioE_SharedGrantBlastRadius() {
    this.selectedChannelId = 'CHN-FB-VIDEO';
    this.v28ActiveImpactReport = calculateSharedGrantBlastRadius({
      workspaceId: this.activeWorkspaceId,
      grantId: 'GRT-META-SUITE-01',
      grants: this.dataset.v28Connected.grants,
      links: this.dataset.v28Connected.connectionLinks,
      connections: this.dataset.v28Connected.connections,
      snapshots: this.dataset.v28Connected.currentSnapshots,
      bindings: this.dataset.v28Connected.workspaceBindings,
      variants: this.workspaceVariants,
      releases: this.workspaceReleases,
      calendarEvents: this.dataset.calendarEvents,
      interactions: this.workspaceInteractions,
      publications: this.workspacePublications,
      clockIso: this.dataset.evaluationClockIso,
    });
    this.v28Mode = 'impact';
    this.statusBanner = {
      tone: 'warn',
      message:
        'Scenario E (Shared Grant Loss Preview): Evaluated GRT-META-SUITE-01 across CH-002 Instagram & CH-003 Facebook. Manual delivery remains unaffected and zero external revocations were executed.',
    };
  }

  toggleV28WorkspaceBindingAccess(
    destinationId: string,
    mode: 'read-only' | 'full-allowed-ops' | 'suspend' | 'activate',
  ) {
    this.captureDraftHistory();
    this.dataset.v28Connected.workspaceBindings = this.dataset.v28Connected.workspaceBindings.map(
      (b) => {
        if (b.workspaceId !== this.activeWorkspaceId || b.destinationRef !== destinationId) {
          return b;
        }
        if (mode === 'suspend') return { ...b, status: 'suspended', revision: b.revision + 1 };
        if (mode === 'activate') return { ...b, status: 'active', revision: b.revision + 1 };
        return {
          ...b,
          accessLevel: mode,
          revision: b.revision + 1,
        };
      },
    );
    this.statusBanner = {
      tone: 'info',
      message: `Updated WorkspaceChannelBinding on ${destinationId} -> ${mode} (Undo available).`,
    };
  }

  previewV28DisconnectOrRevoke(kind: 'disconnect' | 'revoke') {
    const conn = this.v28SelectedRow?.connection;
    if (!conn) return;
    const args = {
      activeWorkspaceId: this.activeWorkspaceId,
      connection: conn,
      links: this.dataset.v28Connected.connectionLinks,
      connections: this.dataset.v28Connected.connections,
      grants: this.dataset.v28Connected.grants,
      bindings: this.dataset.v28Connected.workspaceBindings,
      publications: this.workspacePublications,
    };
    this.v28ActiveDisconnectPreview =
      kind === 'disconnect' ? buildDisconnectPreview(args) : buildRevocationPreview(args);
    this.v28Mode = 'impact';
    this.statusBanner = {
      tone: 'warn',
      message: this.v28ActiveDisconnectPreview.disclosure,
    };
  }

  // -------------------------------------------------------------------------
  // Distribution V29 Derived Projections & Actions
  // -------------------------------------------------------------------------

  v29WorkspacePlans = $derived(
    this.dataset.v29Distribution.plans.filter(
      (p) =>
        p.workspaceId === this.activeWorkspaceId &&
        p.status !== 'superseded' &&
        p.status !== 'archived',
    ),
  );

  v29SelectedPlan = $derived(
    this.v29WorkspacePlans.find((p) => p.revisionId === this.v29SelectedPlanRevisionId) ??
      this.v29WorkspacePlans[0],
  );

  v29PlanStory = $derived.by(() => {
    const srcRef = this.v29SelectedPlan?.sourceRevisionRefs[0];
    if (!srcRef) return undefined;
    const [storyId] = srcRef.split('@');
    return this.workspaceStories.find((s) => s.id === storyId);
  });

  v29ContentFamily = $derived(
    this.v29PlanStory
      ? resolveContentFamily({
          workspaceId: this.activeWorkspaceId,
          storyRef: this.v29PlanStory.id,
          variants: this.dataset.v29Distribution.contentFamilyVariants,
        })
      : [],
  );

  v29PlanBindings = $derived(
    this.v29SelectedPlan
      ? this.dataset.v29Distribution.bindings.filter(
          (b) =>
            b.workspaceId === this.activeWorkspaceId &&
            b.planId === this.v29SelectedPlan!.id &&
            this.v29SelectedPlan!.destinationBindingRevisionRefs.includes(b.revisionId),
        )
      : [],
  );

  v29PlanWaves = $derived(
    this.v29SelectedPlan
      ? [...this.dataset.v29Distribution.waves]
          .filter((w) => w.planId === this.v29SelectedPlan!.id)
          .sort((a, b) => a.relativeOrder - b.relativeOrder)
      : [],
  );

  v29PlanDependencies = $derived(
    this.v29SelectedPlan
      ? this.dataset.v29Distribution.dependencies.filter(
          (d) =>
            d.planRevisionRef === this.v29SelectedPlan!.revisionId ||
            this.v29SelectedPlan!.dependencyRefs.includes(d.id),
        )
      : [],
  );

  v29PlanObligations = $derived(
    this.v29SelectedPlan
      ? this.dataset.v29Distribution.obligations.filter(
          (o) =>
            o.planRevisionRef === this.v29SelectedPlan!.revisionId ||
            this.v29SelectedPlan!.obligationRefs.includes(o.id),
        )
      : [],
  );

  v29PlanJourneyEdges = $derived(
    this.v29SelectedPlan
      ? this.dataset.v29Distribution.journeyEdges.filter(
          (j) =>
            j.planRevisionRef === this.v29SelectedPlan!.revisionId ||
            this.v29SelectedPlan!.journeyEdgeRefs.includes(j.id),
        )
      : [],
  );

  v29PlanScenarios = $derived(
    this.v29SelectedPlan
      ? this.dataset.v29Distribution.scenarios.filter(
          (sc) =>
            sc.basePlanRevisionRef === this.v29SelectedPlan!.revisionId ||
            sc.basePlanRevisionRef.startsWith(`${this.v29SelectedPlan!.id}@`),
        )
      : [],
  );

  v29PlanValidityPassport = $derived(
    this.v29SelectedPlan
      ? this.dataset.v29Distribution.validityPassports.find(
          (vp) =>
            vp.planRevisionRef === this.v29SelectedPlan!.revisionId ||
            vp.planRevisionRef.startsWith(`${this.v29SelectedPlan!.id}@`),
        )
      : undefined,
  );

  v29BindingResolutions = $derived.by(() => {
    const map = new Map<string, ReturnType<typeof resolveBindingEligibility>>();
    for (const b of this.v29PlanBindings) {
      const variant = this.dataset.v29Distribution.contentFamilyVariants.find(
        (v) => v.revisionId === b.contentVariantRevisionRef,
      );
      map.set(
        b.revisionId,
        resolveBindingEligibility({
          workspaceId: this.activeWorkspaceId,
          binding: b,
          variant,
          assets: this.dataset.assets,
          rightsRecords: this.dataset.rightsRecords,
          formatProfiles: this.dataset.formatProfiles,
          stories: this.workspaceStories,
          integrityAssessments: this.dataset.v29Distribution.integrityAssessments,
          v28Destinations: this.dataset.v28Connected.destinations,
          v28Connections: this.dataset.v28Connected.connections,
          v28Links: this.dataset.v28Connected.connectionLinks,
          v28Grants: this.dataset.v28Connected.grants,
          v28Credentials: this.dataset.v28Connected.credentialProjections,
          v28Snapshots: this.dataset.v28Connected.currentSnapshots,
          v28Evidence: this.dataset.v28Connected.capabilityEvidence,
          v28Bindings: this.dataset.v28Connected.workspaceBindings,
          adapters: this.dataset.adapters,
          clockIso: this.dataset.evaluationClockIso,
        }),
      );
    }
    return map;
  });

  v29BindingEligibilitiesMap = $derived.by(() => {
    const map = new Map<string, DistributionEligibility>();
    for (const [k, v] of this.v29BindingResolutions) map.set(k, v.eligibility);
    return map;
  });

  v29BindingIntegrityMap = $derived.by(() => {
    const map = new Map<string, ValidationOutcome>();
    for (const [k, v] of this.v29BindingResolutions) map.set(k, v.integrityOutcome);
    return map;
  });

  v29BindingPreparationsMap = $derived.by(() => {
    const map = new Map<string, PreparationState>();
    for (const [k, v] of this.v29BindingResolutions) map.set(k, v.preparation);
    return map;
  });

  v29SelectedBinding = $derived(
    this.v29PlanBindings.find((b) => b.revisionId === this.v29SelectedBindingRevisionId) ??
      this.v29PlanBindings[0],
  );

  v29SelectedBindingVariant = $derived(
    this.v29SelectedBinding
      ? this.dataset.v29Distribution.contentFamilyVariants.find(
          (v) => v.revisionId === this.v29SelectedBinding!.contentVariantRevisionRef,
        )
      : undefined,
  );

  v29SelectedBindingResolution = $derived(
    this.v29SelectedBinding
      ? this.v29BindingResolutions.get(this.v29SelectedBinding.revisionId)
      : undefined,
  );

  v29CycleResult = $derived(
    detectDependencyCycles({
      bindings: this.v29PlanBindings,
      waves: this.v29PlanWaves,
      dependencies: this.v29PlanDependencies,
    }),
  );

  v29SelectedBindingPrerequisites = $derived(
    this.v29SelectedBinding
      ? resolvePrerequisiteState({
          binding: this.v29SelectedBinding,
          dependencies: this.v29PlanDependencies,
          publications: this.workspacePublications,
        })
      : undefined,
  );

  v29ValidityDecision = $derived(
    resolveContentValidity({
      passport: this.v29PlanValidityPassport,
      rightsRecords: this.dataset.rightsRecords,
      clockIso: this.dataset.evaluationClockIso,
    }),
  );

  v29SelectedBindingIntentCheck = $derived(
    this.v29SelectedPlan &&
      this.v29SelectedBinding &&
      this.v29SelectedBindingResolution &&
      this.v29SelectedBindingPrerequisites
      ? validateDistributionIntent({
          plan: this.v29SelectedPlan,
          binding: this.v29SelectedBinding,
          variant: this.v29SelectedBindingVariant,
          bindingResolution: this.v29SelectedBindingResolution,
          prerequisiteState: this.v29SelectedBindingPrerequisites,
          cycleResult: this.v29CycleResult,
          validityDecision: this.v29ValidityDecision,
        })
      : undefined,
  );

  v29StaleVariants = $derived(
    this.v29SelectedPlan
      ? detectStaleVariantReferences({
          plan: this.v29SelectedPlan,
          stories: this.workspaceStories,
          variants: this.dataset.v29Distribution.contentFamilyVariants,
          bindings: this.v29PlanBindings,
        })
      : [],
  );

  v29MissingCaveats = $derived(
    this.v29SelectedPlan
      ? detectMissingCaveatReviews({
          plan: this.v29SelectedPlan,
          obligations: this.v29PlanObligations,
          bindings: this.v29PlanBindings,
          variants: this.dataset.v29Distribution.contentFamilyVariants,
          assessments: this.dataset.v29Distribution.integrityAssessments,
        })
      : [],
  );

  v29CoverageProjection = $derived(
    this.v29SelectedPlan
      ? calculateNarrativeCoverage({
          plan: this.v29SelectedPlan,
          obligations: this.v29PlanObligations,
          bindings: this.v29PlanBindings,
          variants: this.dataset.v29Distribution.contentFamilyVariants,
          bindingEligibilities: this.v29BindingEligibilitiesMap,
          bindingPreparations: this.v29BindingPreparationsMap,
          scope: this.v29CoverageScope,
          basis: this.v29CoverageBasis,
        })
      : undefined,
  );

  v29MasterVsSupportingCoverage = $derived.by(() => {
    if (!this.v29SelectedPlan) return undefined;
    const normalizePlan = {
      ...this.v29SelectedPlan,
      revisionId: this.v29PlanObligations[0]?.planRevisionRef ?? this.v29SelectedPlan.revisionId,
    };
    return {
      masterReviewed: calculateNarrativeCoverage({
        plan: normalizePlan,
        obligations: this.v29PlanObligations,
        bindings: this.v29PlanBindings,
        variants: this.dataset.v29Distribution.contentFamilyVariants,
        bindingEligibilities: this.v29BindingEligibilitiesMap,
        bindingPreparations: this.v29BindingPreparationsMap,
        scope: 'master-story',
        basis: 'reviewed-eligible',
      }).summary,
      supportingReviewed: calculateNarrativeCoverage({
        plan: normalizePlan,
        obligations: this.v29PlanObligations,
        bindings: this.v29PlanBindings,
        variants: this.dataset.v29Distribution.contentFamilyVariants,
        bindingEligibilities: this.v29BindingEligibilitiesMap,
        bindingPreparations: this.v29BindingPreparationsMap,
        scope: 'supporting-variants',
        basis: 'reviewed-eligible',
      }).summary,
      entirePlanned: calculateNarrativeCoverage({
        plan: normalizePlan,
        obligations: this.v29PlanObligations,
        bindings: this.v29PlanBindings,
        variants: this.dataset.v29Distribution.contentFamilyVariants,
        bindingEligibilities: this.v29BindingEligibilitiesMap,
        bindingPreparations: this.v29BindingPreparationsMap,
        scope: 'entire-plan',
        basis: 'planned',
      }).summary,
    };
  });

  v29ScenarioEvaluations = $derived(
    this.v29SelectedPlan
      ? compareDistributionScenarios(
          this.v29PlanScenarios.map((scenario) =>
            evaluateScenarioFeasibility({
              scenario,
              plan: {
                ...this.v29SelectedPlan!,
                revisionId:
                  this.v29PlanObligations[0]?.planRevisionRef ?? this.v29SelectedPlan!.revisionId,
              },
              allBindings: this.v29PlanBindings,
              variants: this.dataset.v29Distribution.contentFamilyVariants,
              obligations: this.v29PlanObligations,
              waves: this.v29PlanWaves,
              dependencies: this.v29PlanDependencies,
              workItems: this.dataset.v29Distribution.workItems,
              bindingEligibilities: this.v29BindingEligibilitiesMap,
              bindingIntegrityOutcomes: this.v29BindingIntegrityMap,
              bindingPreparations: this.v29BindingPreparationsMap,
            }),
          ),
        )
      : [],
  );

  v29SelectedScenario = $derived(
    this.v29PlanScenarios.find((s) => s.id === this.v29SelectedScenarioId) ??
      this.v29PlanScenarios[0],
  );

  v29SelectedScenarioEvaluation = $derived(
    this.v29ScenarioEvaluations.find((e) => e.scenarioRef === this.v29SelectedScenario?.id) ??
      this.v29ScenarioEvaluations[0],
  );

  v29SelectedMarginalContribution = $derived(
    this.v29SelectedScenario && this.v29SelectedBinding
      ? calculateMarginalContribution({
          scenario: this.v29SelectedScenario,
          targetBindingRevisionRef: this.v29SelectedBinding.revisionId,
          allBindings: this.v29PlanBindings,
          variants: this.dataset.v29Distribution.contentFamilyVariants,
          workItems: this.dataset.v29Distribution.workItems,
        })
      : undefined,
  );

  v29PortfolioSummary = $derived(
    derivePortfolioSummary({
      workspaceId: this.activeWorkspaceId,
      plans: this.v29WorkspacePlans,
      bindings: this.v29PlanBindings,
      variants: this.v29ContentFamily,
      bindingEligibilities: this.v29BindingEligibilitiesMap,
      integrityOutcomes: this.v29BindingIntegrityMap,
      staleVariants: this.v29StaleVariants,
    }),
  );

  v29DistributionDebt = $derived(
    this.v29SelectedPlan && this.v29CoverageProjection
      ? deriveDistributionDebt({
          plan: this.v29SelectedPlan,
          obligations: this.v29PlanObligations,
          coverageAssessments: this.v29CoverageProjection.assessments,
          bindings: this.v29PlanBindings,
          variants: this.v29ContentFamily,
          staleVariants: this.v29StaleVariants,
          missingCaveats: this.v29MissingCaveats,
          cycleResult: this.v29CycleResult,
          scenarioEvaluation: this.v29SelectedScenarioEvaluation,
        })
      : [],
  );

  v29PlanValidation = $derived(
    this.v29SelectedPlan && this.v29CoverageProjection
      ? validateV29DistributionPlan({
          plan: this.v29SelectedPlan,
          stories: this.workspaceStories,
          bindings: this.v29PlanBindings,
          cycleResult: this.v29CycleResult,
          coverageAssessments: this.v29CoverageProjection.assessments,
          obligations: this.v29PlanObligations,
          bindingEligibilities: this.v29BindingEligibilitiesMap,
          integrityOutcomes: this.v29BindingIntegrityMap,
          validityPassport: this.v29PlanValidityPassport,
          rightsRecords: this.dataset.rightsRecords,
          clockIso: this.dataset.evaluationClockIso,
        })
      : undefined,
  );

  v29AtlasGraph = $derived(
    this.v29SelectedPlan
      ? buildNarrativeDistributionAtlas({
          plan: this.v29SelectedPlan,
          stories: this.workspaceStories,
          variants: this.v29ContentFamily,
          bindings: this.v29PlanBindings,
          v28Destinations: this.dataset.v28Connected.destinations,
          intents: this.dataset.v29Distribution.intentPayloads.filter(
            (i) => i.workspaceId === this.activeWorkspaceId,
          ),
          intentEvents: this.dataset.v29Distribution.intentEvents,
          bindingEligibilities: this.v29BindingEligibilitiesMap,
          integrityOutcomes: this.v29BindingIntegrityMap,
          staleBindingRefs: new Set(this.v29StaleVariants.map((s) => s.bindingRevisionRef)),
          purposeFilter: this.v29AtlasPurposeFilter,
          destinationFilter: this.v29AtlasDestinationFilter,
          localeFilter: this.v29AtlasLocaleFilter,
          waveFilter: this.v29AtlasWaveFilter,
        })
      : { nodes: [], edges: [] },
  );

  v29RedundancyFindings = $derived(
    detectVariantRedundancy({
      bindings: this.v29PlanBindings,
      variants: this.v29ContentFamily,
    }),
  );

  v29SubstitutionCandidates = $derived(
    this.v29SelectedBinding
      ? resolveChannelSubstitutions({
          workspaceId: this.activeWorkspaceId,
          unavailableBinding: this.v29SelectedBinding,
          variant: this.v29SelectedBindingVariant,
          slots: this.dataset.v29Distribution.matrixSlots,
          formatProfiles: this.dataset.formatProfiles,
          v28Destinations: this.dataset.v28Connected.destinations,
          v28Bindings: this.dataset.v28Connected.workspaceBindings,
        })
      : [],
  );

  v29BatchPreview = $derived(
    this.v29SelectedPlan
      ? previewBatchAssignment({
          planId: this.v29SelectedPlan.id,
          workspaceId: this.activeWorkspaceId,
          variantRevisionRefs: this.v29BatchSelectedVariantRevs,
          targetSlots: this.dataset.v29Distribution.matrixSlots.filter((s) =>
            this.v29BatchSelectedSlotIds.includes(s.slotId),
          ),
          locale: 'en-US',
          occurrenceRef: 'OCC-S02-BATCH-DRAFT',
          variants: this.v29ContentFamily,
          existingBindings: this.v29PlanBindings,
          formatProfiles: this.dataset.formatProfiles,
          v28Destinations: this.dataset.v28Connected.destinations,
          v28Bindings: this.dataset.v28Connected.workspaceBindings,
        })
      : [],
  );

  v29ValidatedJourneyEdges = $derived(
    this.v29PlanJourneyEdges.map((edge) => ({
      edge,
      validation: validateJourneyEdge({
        edge,
        bindings: this.v29PlanBindings,
        variants: this.v29ContentFamily,
        formatProfiles: this.dataset.formatProfiles,
        publications: this.workspacePublications,
      }),
    })),
  );

  v29WorkspaceIntents = $derived(
    this.dataset.v29Distribution.intentPayloads
      .filter((i) => i.workspaceId === this.activeWorkspaceId)
      .map((payload) => ({
        payload,
        lifecycle: deriveIntentLifecycle({
          intentId: payload.id,
          events: this.dataset.v29Distribution.intentEvents,
        }),
        events: this.dataset.v29Distribution.intentEvents.filter((e) => e.intentRef === payload.id),
      })),
  );

  // V29 Mutations & Interactive Scenarios A–G
  selectV29Binding(bindingRevisionId: string) {
    const b = this.v29PlanBindings.find((item) => item.revisionId === bindingRevisionId);
    if (!b) return;
    this.v29SelectedBindingRevisionId = b.revisionId;
    this.selectedChannelId = b.destinationChannelRef;
  }

  updateV29BindingDraft(
    bindingRevisionId: string,
    patch: Partial<{
      primaryPurpose: CommunicationPurpose;
      intendedDeliveryMode: IntendedDeliveryMode;
      waveRef: string | null;
      reviewState: BindingReviewState;
      assignmentState: BindingAssignmentState;
    }>,
  ) {
    this.captureDraftHistory();
    this.dataset.v29Distribution.bindings = this.dataset.v29Distribution.bindings.map((b) =>
      b.revisionId === bindingRevisionId ? { ...b, ...patch } : b,
    );
    this.statusBanner = {
      tone: 'info',
      message: `Updated local draft binding ${bindingRevisionId} (Undo available; frozen intents & releases untouched).`,
    };
  }

  approveV29PlanForIntentPreparation() {
    if (!this.v29SelectedPlan) return;
    if (this.v29CycleResult.hasCycle) {
      this.statusBanner = {
        tone: 'block',
        message: `PLAN APPROVAL BLOCKED: ${this.v29CycleResult.blockingReason}`,
      };
      return;
    }
    this.captureDraftHistory();
    this.dataset.v29Distribution.plans = this.dataset.v29Distribution.plans.map((p) =>
      p.revisionId === this.v29SelectedPlan!.revisionId ? { ...p, status: 'approved' } : p,
    );
    this.statusBanner = {
      tone: 'ok',
      message: `Marked distribution plan ${this.v29SelectedPlan.revisionId} as approved for Distribution Intent preparation (does not grant publishing authority).`,
    };
  }

  fixV29JourneyMechanism(edgeId: string, mechanism: JourneyEdge['mechanism']) {
    this.captureDraftHistory();
    this.dataset.v29Distribution.journeyEdges = this.dataset.v29Distribution.journeyEdges.map(
      (j) => (j.id === edgeId ? { ...j, mechanism } : j),
    );
    this.statusBanner = {
      tone: 'ok',
      message: `Updated audience journey edge ${edgeId} mechanism to "${mechanism}".`,
    };
  }

  requestV29DerivativePreparation(variantId: string, obligationId: string | null = null) {
    if (!this.v29SelectedPlan) return;
    const variant = this.v29ContentFamily.find((v) => v.id === variantId);
    if (!variant) return;

    this.captureDraftHistory();
    const proposal: PreparationRequestProposal = {
      id: `PREP-REQ-${variant.id}-${this.dataset.v29Distribution.preparationProposals.length + 1}`,
      workspaceId: this.activeWorkspaceId,
      planRevisionRef: this.v29SelectedPlan.revisionId,
      targetOwnerModule: variant.canonicalOwnerModule,
      sourceRevisionRef: variant.sourceRevisionRef,
      requestedVariantRef: variant.revisionId,
      obligationRef: obligationId,
      requestedFormatCategory: variant.formatCategory,
      languageTag: variant.languageTag,
      requirementSummary: `Prepare & approve ${variant.title} (${variant.durationOrLengthLabel}) from ${variant.sourceRevisionRef} preserving mandatory bounded-retrieval caveats.`,
      status: 'handed-off-for-review',
      createdAt: this.dataset.evaluationClockIso,
    };
    this.dataset.v29Distribution.preparationProposals = [
      proposal,
      ...this.dataset.v29Distribution.preparationProposals,
    ];
    this.stageCrossModuleHandoffPreview(
      variant.canonicalOwnerModule === 'Media Library'
        ? 'Media Intelligence'
        : variant.canonicalOwnerModule,
      proposal.id,
      `Preparation Request: ${variant.id} -> ${variant.canonicalOwnerModule}`,
      proposal.requirementSummary,
    );
    this.statusBanner = {
      tone: 'ok',
      message: `Staged Preparation Request Proposal ${proposal.id} to ${variant.canonicalOwnerModule} (Distribution never generates or edits media directly).`,
    };
  }

  commitV29BatchAssignment() {
    if (!this.v29SelectedPlan) return;
    const stageable = this.v29BatchPreview.filter(
      (p) => p.outcome === 'ready-to-stage-draft' || p.outcome === 'conditional-manual-or-prep',
    );
    const blocked = this.v29BatchPreview.filter(
      (p) => p.outcome !== 'ready-to-stage-draft' && p.outcome !== 'conditional-manual-or-prep',
    );
    if (stageable.length === 0) {
      this.statusBanner = {
        tone: 'warn',
        message: `Batch Assignment committed 0 bindings (${blocked.length} incompatible or duplicate combinations explicitly rejected).`,
      };
      return;
    }

    this.captureDraftHistory();
    const addedRefs: string[] = [];
    let counter = this.dataset.v29Distribution.bindings.length + 1;

    for (const item of stageable) {
      const variant = this.v29ContentFamily.find((v) => v.revisionId === item.variantRevisionRef);
      const dest = this.dataset.v28Connected.destinations.find(
        (d) => d.id === item.destinationChannelRef,
      );
      if (!variant || !dest) continue;

      const id = `DB-${String(counter).padStart(3, '0')}`;
      const revId = `${id}@r1`;
      counter += 1;
      addedRefs.push(revId);

      const newBinding: DestinationBinding = {
        id,
        revision: 1,
        revisionId: revId,
        workspaceId: this.activeWorkspaceId,
        planId: this.v29SelectedPlan.id,
        sourceRevisionRefs: [variant.sourceRevisionRef],
        contentVariantRevisionRef: variant.revisionId,
        assetRevisionRefs: variant.assetRevisionRefs,
        metadataRevisionRef: variant.metadataRevisionRef,
        destinationChannelRef: dest.id,
        platformFormatRef: item.formatProfileRef,
        connectionRouteRef: null,
        capabilitySnapshotRef: null,
        requirementsRevisionRef: null,
        objectiveRefs: this.v29SelectedPlan.objectiveRefs,
        primaryPurpose: 'discover',
        secondaryPurposes: [],
        locale: variant.languageTag,
        marketRef: 'GLOBAL-EN',
        occurrenceRef: 'OCC-S02-BATCH-DRAFT',
        waveRef: 'W03',
        obligationRefs: [],
        dependencyRefs: ['DEP-W03-ON-DB001'],
        integrityResultRefs: [],
        assignmentState: 'assigned',
        intendedDeliveryMode: dest.preferredDeliveryMode,
        reviewState: 'draft',
        reviewEvidenceRefs: [],
        rationale: `Staged via capability-aware Batch Assignment (reuses asset(s) [${variant.assetRevisionRefs.join(', ')}] without copying files).`,
        readOnlyPublicationRecordRef: null,
        isSimulated: true,
      };
      this.dataset.v29Distribution.bindings = [
        ...this.dataset.v29Distribution.bindings,
        newBinding,
      ];
    }

    this.dataset.v29Distribution.plans = this.dataset.v29Distribution.plans.map((p) =>
      p.revisionId === this.v29SelectedPlan!.revisionId
        ? {
            ...p,
            destinationBindingRevisionRefs: [...p.destinationBindingRevisionRefs, ...addedRefs],
          }
        : p,
    );

    this.statusBanner = {
      tone: 'ok',
      message: `Staged ${addedRefs.length} draft binding(s) [${addedRefs.join(', ')}]; ${blocked.length} incompatible/duplicate item(s) reported without silent skipping.`,
    };
  }

  previewV29ScenarioAdoption(scenarioId: string) {
    if (!this.v29SelectedPlan) return;
    const scenario = this.v29PlanScenarios.find((s) => s.id === scenarioId);
    if (!scenario) return;
    const candidate = createDistributionPlanDraft({
      basePlan: this.v29SelectedPlan,
      nextBindingRefs: scenario.selectedBindingRevisionRefs,
      nextBudgetHours: scenario.preparationBudgetHours,
      titleSuffix: scenario.name,
      clockIso: this.dataset.evaluationClockIso,
    });
    this.v29ScenarioAdoptionPreviewDiff = comparePlanRevisions({
      previous: this.v29SelectedPlan,
      candidate,
    });
  }

  adoptV29ScenarioAsDraftPlan(scenarioId: string) {
    if (!this.v29SelectedPlan) return;
    const scenario = this.v29PlanScenarios.find((s) => s.id === scenarioId);
    if (!scenario) return;

    this.captureDraftHistory();
    const draft = createDistributionPlanDraft({
      basePlan: this.v29SelectedPlan,
      nextBindingRefs: scenario.selectedBindingRevisionRefs,
      nextBudgetHours: scenario.preparationBudgetHours,
      titleSuffix: scenario.name,
      clockIso: this.dataset.evaluationClockIso,
    });
    this.dataset.v29Distribution.plans = [draft, ...this.dataset.v29Distribution.plans];
    this.v29SelectedPlanRevisionId = draft.revisionId;
    this.v29ScenarioAdoptionPreviewDiff = null;
    this.statusBanner = {
      tone: 'ok',
      message: `Created new local draft plan revision ${draft.revisionId} from scenario "${scenario.name}" (previous revision ${this.v29SelectedPlan.revisionId} and active ReleasePackages preserved unchanged).`,
    };
  }

  applyV29PlaybookToDraft(playbookId: string) {
    if (!this.v29SelectedPlan) return;
    const playbook = this.dataset.v29Distribution.playbooks.find((pb) => pb.id === playbookId);
    if (!playbook) return;

    this.captureDraftHistory();
    const draft = applyDistributionPlaybook({
      basePlan: this.v29SelectedPlan,
      playbook,
      availableBindings: this.v29PlanBindings,
      variants: this.v29ContentFamily,
      clockIso: this.dataset.evaluationClockIso,
    });
    this.dataset.v29Distribution.plans = [draft, ...this.dataset.v29Distribution.plans];
    this.v29SelectedPlanRevisionId = draft.revisionId;
    this.statusBanner = {
      tone: 'ok',
      message: `Applied playbook "${playbook.name}" into new draft revision ${draft.revisionId} (all mandatory gates re-evaluated).`,
    };
  }

  // Scenario A & Section 23: Immutable Distribution Intent Preparation & Publishing Handoff
  prepareAndHandoffV29DistributionIntent(bindingRevisionId?: string) {
    const targetId = bindingRevisionId ?? this.v29SelectedBinding?.revisionId;
    if (!this.v29SelectedPlan || !targetId) return;
    const binding = this.v29PlanBindings.find((b) => b.revisionId === targetId);
    if (!binding) return;
    const variant = this.v29ContentFamily.find(
      (v) => v.revisionId === binding.contentVariantRevisionRef,
    );
    const resolution = this.v29BindingResolutions.get(binding.revisionId);
    if (!resolution) return;
    const prereq = resolvePrerequisiteState({
      binding,
      dependencies: this.v29PlanDependencies,
      publications: this.workspacePublications,
    });
    const decision = validateDistributionIntent({
      plan: this.v29SelectedPlan,
      binding,
      variant,
      bindingResolution: resolution,
      prerequisiteState: prereq,
      cycleResult: this.v29CycleResult,
      validityDecision: this.v29ValidityDecision,
    });

    if (
      decision.outcome === 'intent-blocked' ||
      !variant ||
      binding.intendedDeliveryMode === 'undecided'
    ) {
      this.v29Mode = 'handoff';
      this.statusBanner = {
        tone: 'block',
        message: decision.summary,
      };
      return;
    }

    const candidateId = computeDistributionIntentId({
      planRevisionRef: this.v29SelectedPlan.revisionId,
      bindingRevisionRef: binding.revisionId,
      sourceRevisionRefs: binding.sourceRevisionRefs,
      variantRevisionRef: binding.contentVariantRevisionRef,
      destinationChannelRef: binding.destinationChannelRef,
      platformFormatRef: binding.platformFormatRef,
      locale: binding.locale,
      deliveryMode: binding.intendedDeliveryMode,
    });

    const dup = detectDuplicateHandoff({
      candidateIntentId: candidateId,
      existingIntents: this.dataset.v29Distribution.intentPayloads,
      intentEvents: this.dataset.v29Distribution.intentEvents,
    });
    if (dup.isDuplicate && dup.existingIntent) {
      this.v29Mode = 'handoff';
      this.statusBanner = {
        tone: 'warn',
        message: `DUPLICATE HANDOFF PREVENTED: Immutable intent ${dup.existingIntent.id} is already active for ${binding.revisionId}; zero duplicate release requests created.`,
      };
      return;
    }

    const wave = this.v29PlanWaves.find((w) => w.id === binding.waveRef);
    const payload = buildDistributionIntent({
      plan: this.v29SelectedPlan,
      binding,
      variant,
      wave,
      bindingResolution: resolution,
      prerequisiteState: prereq,
      validationDecision: decision,
      clockIso: this.dataset.evaluationClockIso,
    });
    if (!payload) return;

    const preparedEvent = {
      id: `DIEVT-${payload.id}-PREP-${this.dataset.v29Distribution.intentEvents.length + 1}`,
      intentRef: payload.id,
      kind: 'prepared' as const,
      evidenceRefs: [...payload.reviewEvidenceRefs],
      reason: `Immutable payload prepared (${payload.readiness}).`,
      occurredAt: this.dataset.evaluationClockIso,
    };
    const handedOffEvent = {
      id: `DIEVT-${payload.id}-HND-${this.dataset.v29Distribution.intentEvents.length + 2}`,
      intentRef: payload.id,
      kind: 'handed-off' as const,
      evidenceRefs: [this.v29SelectedPlan.revisionId, binding.revisionId],
      reason:
        'Handed off to Channels → Publishing for ReleasePackage preflight (grantsPublishingAuthority: false).',
      occurredAt: this.dataset.evaluationClockIso,
    };

    this.dataset.v29Distribution.intentPayloads = [
      payload,
      ...this.dataset.v29Distribution.intentPayloads.filter((i) => i.id !== payload.id),
    ];
    this.dataset.v29Distribution.intentEvents = [
      ...this.dataset.v29Distribution.intentEvents,
      preparedEvent,
      handedOffEvent,
    ];
    this.stageCrossModuleHandoffPreview(
      'Channels → Publishing',
      payload.id,
      `Distribution Intent ${payload.id} (${payload.readiness})`,
      `${binding.id} -> ${binding.destinationChannelRef} (${binding.platformFormatRef}, ${binding.locale}) · grantsPublishingAuthority: false`,
    );
    this.v29Mode = 'handoff';
    this.statusBanner = {
      tone: 'ok',
      message: `Prepared & handed off immutable Distribution Intent ${payload.id} (${payload.readiness}). Publishing owns final preflight and authorization.`,
    };
  }

  acknowledgeV29IntentLocally(intentId: string) {
    const intent = this.dataset.v29Distribution.intentPayloads.find((i) => i.id === intentId);
    if (!intent) return;
    const evt = {
      id: `DIEVT-${intent.id}-ACK-${this.dataset.v29Distribution.intentEvents.length + 1}`,
      intentRef: intent.id,
      kind: 'acknowledged' as const,
      evidenceRefs: [intent.id],
      reason:
        'Simulated Publishing intake acknowledgement recorded (acknowledgement != external publication success).',
      occurredAt: this.dataset.evaluationClockIso,
    };
    this.dataset.v29Distribution.intentEvents = [...this.dataset.v29Distribution.intentEvents, evt];
    this.statusBanner = {
      tone: 'ok',
      message: `Recorded simulated Publishing acknowledgement on ${intent.id} while keeping payload frozen and immutable.`,
    };
  }

  // Scenario B — Meaning Distortion Guard
  runV29ScenarioB_MeaningDistortionGuard() {
    this.selectV29Binding('DB-003@r1');
    this.v29BottomDockTab = 'integrity';
    this.stageCrossModuleHandoffPreview(
      'Script',
      'SC-024-RISK@r1',
      'Scenario B Correction Request: Restore Bounded-Retrieval Caveat on SC-024-RISK',
      'Short-form variant claimed "AI agents remember everything" and omitted CAV-BOUNDED-RETRIEVAL. Distribution blocked handoff without silently rewriting Script.',
    );
    this.prepareAndHandoffV29DistributionIntent('DB-003@r1');
  }

  // Scenario C & G — Source Correction v7 -> v8 + Selective Invalidation & Localization Drift
  runV29ScenarioC_SourceCorrectionV7ToV8() {
    this.introduceUpstreamStoryRevisionV8();
    const report = calculateDistributionImpact({
      workspaceId: this.activeWorkspaceId,
      triggerKind: 'claim-correction',
      storyId: 'ST-024',
      previousRevisionRef: 'ST-024@v7',
      currentRevisionRef: 'ST-024@v8',
      changeRefs: ['CLM-MEM-02-CHECKPOINT-CORRECTION'],
      variants: this.dataset.v29Distribution.contentFamilyVariants,
      bindings: this.dataset.v29Distribution.bindings,
      journeyEdges: this.dataset.v29Distribution.journeyEdges,
      intents: this.dataset.v29Distribution.intentPayloads,
      releases: this.workspaceReleases,
      publications: this.workspacePublications,
      clockIso: this.dataset.evaluationClockIso,
    });
    this.dataset.v29Distribution.impactReports = [
      report,
      ...this.dataset.v29Distribution.impactReports.filter((r) => r.id !== report.id),
    ];

    // Append 'invalidated' lifecycle event to existing ST-024@v7 intents WITHOUT mutating their frozen payloads!
    const affectedIntents = this.dataset.v29Distribution.intentPayloads.filter(
      (i) => i.workspaceId === this.activeWorkspaceId && i.sourceRevisionRefs.includes('ST-024@v7'),
    );
    const invEvents = affectedIntents.map((intent, idx) => ({
      id: `DIEVT-${intent.id}-INV-V8-${this.dataset.v29Distribution.intentEvents.length + idx + 1}`,
      intentRef: intent.id,
      kind: 'invalidated' as const,
      evidenceRefs: [report.id, 'ST-024@v8'],
      reason:
        'Upstream source ST-024 advanced from v7 to v8; frozen v7 intent payload preserved untouched while lifecycle marked invalidated.',
      occurredAt: this.dataset.evaluationClockIso,
    }));
    if (invEvents.length > 0) {
      this.dataset.v29Distribution.intentEvents = [
        ...this.dataset.v29Distribution.intentEvents,
        ...invEvents,
      ];
    }

    this.v29Mode = 'lifecycle';
    this.v29BottomDockTab = 'impact';
    this.statusBanner = {
      tone: 'warn',
      message: `Scenario C & G (Source Correction ST-024 v7 -> v8): Generated selective Revision Impact Report ${report.id}, flagged Arabic localization drift (AR-024@r1), preserved historical publications, and invalidated ${invEvents.length} v7 intent lifecycle(s) without mutating frozen payloads.`,
    };
  }

  // Scenario D — Direct Capability Loss & Substitution Preview
  runV29ScenarioD_DirectCapabilityLossAndSubstitution() {
    this.dataset.v28Connected.currentSnapshots = this.dataset.v28Connected.currentSnapshots.map(
      (s) =>
        s.id === 'V28SNAP-CH002-META-PUBLISH'
          ? {
              ...s,
              grantStatus: 'revoked',
              effectivePermissionRefs: [],
              supportedDeliveryModes: ['manual'],
            }
          : s,
    );
    this.selectV29Binding('DB-005@r2');
    this.v29Mode = 'matrix';
    this.statusBanner = {
      tone: 'warn',
      message:
        'Scenario D (Direct Route Capability Loss): Consumed Connected Channels V28 grant revocation on CH-002 Instagram -> DB-005@r2 direct route blocked; Manual Passport & compatible format substitutions surfaced for human review.',
    };
  }

  // Scenario E — Combined Wave + Binding Circular Dependency Detection
  runV29ScenarioE_InjectCircularDependencyTest() {
    if (!this.v29SelectedPlan) return;
    if (this.dataset.v29Distribution.dependencies.some((d) => d.id === 'DEP-CYCLE-TEST-E')) {
      this.v29Mode = 'waves';
      return;
    }
    this.captureDraftHistory();
    const cyclicDep: DistributionDependency = {
      id: 'DEP-CYCLE-TEST-E',
      planRevisionRef: this.v29SelectedPlan.revisionId,
      dependent: { kind: 'binding', ref: 'DB-001@r2' },
      prerequisite: { kind: 'wave', ref: 'W03' }, // W03 already depends on DB-001@r2 -> cross-level cycle!
      condition: 'wave-prerequisite',
      mandatory: true,
      minimumDelaySeconds: null,
      currentlySatisfiedInFixture: false,
      futureConditionalAcceptable: true,
      evidenceRefs: [],
      notes:
        'Scenario E test edge creating combined wave-binding cycle DB-001@r2 -> DB-002@r2 -> DB-001@r2.',
    };
    this.dataset.v29Distribution.dependencies = [
      ...this.dataset.v29Distribution.dependencies,
      cyclicDep,
    ];
    this.v29Mode = 'waves';
    this.statusBanner = {
      tone: 'block',
      message:
        'Scenario E (Circular Mandatory Prerequisites): Injected DB-001@r2 -> W03 edge; combined wave+binding cycle detected and plan approval / intent handoff blocked without auto-deleting edges (use Undo or Remove Test Cycle).',
    };
  }

  clearV29ScenarioECycle() {
    this.captureDraftHistory();
    this.dataset.v29Distribution.dependencies = this.dataset.v29Distribution.dependencies.filter(
      (d) => d.id !== 'DEP-CYCLE-TEST-E',
    );
    this.statusBanner = {
      tone: 'ok',
      message: 'Removed Scenario E test cycle dependency through explicit user action.',
    };
  }
}

export function channelsWorkspace(
  session: ProductionSession = productionSession(),
): ChannelsWorkspaceController {
  return session.owner(ChannelsWorkspaceController);
}
