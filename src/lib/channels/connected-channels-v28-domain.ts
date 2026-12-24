// Strict TypeScript Domain Contracts for VAS — Channels / Connected Channels V28:
// Account Topology, Platform Capability Intelligence & Connection Reliability Fabric.
// Reuses & safely extends canonical Channels V27 types (Section 3 & Section 28).
// STRICTLY FRONTEND ONLY. Zero passwords, access tokens, refresh tokens, or client secrets.

import type {
  CapabilityAvailability,
  ChannelAdapterInterface,
  ChannelDataOrigin,
  ChannelDeliveryMode,
  ChannelOperation,
  ChannelsDecisionAssessment,
  EvidenceFreshness,
} from './domain.ts';

// ---------------------------------------------------------------------------
// 28.1 Shared V28 Enumerations
// ---------------------------------------------------------------------------

export type ConnectionMethod =
  | 'native-oauth'
  | 'authorized-intermediary'
  | 'read-only'
  | 'assisted-sharing'
  | 'manual'
  | 'report-import';

export type GrantStatus = 'granted' | 'partial' | 'not-granted' | 'denied' | 'revoked' | 'unknown';

export type DestinationIdentityStatus = 'verified' | 'unverified' | 'mismatch';

export type ConnectedChannelsWorkbenchMode =
  'registry' | 'topology' | 'capability' | 'permission' | 'health' | 'drift' | 'impact' | 'wizard';

export type TopologyAtlasMode =
  'platform' | 'identity' | 'workspace' | 'grant' | 'dependency' | 'unassigned';

// ---------------------------------------------------------------------------
// 28.2 External Identity Reference (Zero Credentials / Masked Safe Metadata Only)
// ---------------------------------------------------------------------------

export interface ExternalIdentityRef {
  readonly id: string;
  readonly platformRef: string;
  readonly externalIdentityId: string | null;
  readonly identifierNamespace: string | null;
  readonly displayLabel: string;
  readonly maskedIdentifier: string | null;
  readonly controllingAccountRef: string | null;
  readonly verificationStatus: DestinationIdentityStatus;
  readonly evidenceRefs: readonly string[];
  readonly origin: ChannelDataOrigin;
}

// ---------------------------------------------------------------------------
// 28.3 Canonical V28 Destination Identity Extension (Reconciled 1:1 with V27)
// ---------------------------------------------------------------------------

export interface V28ChannelDestination {
  readonly id: string; // Matches canonical V27 destination ID where present (or CH-00X for V28-added records)
  readonly v28Code: string; // Stable CH-001..CH-011 code (Section 35)
  readonly platformRef: string;
  readonly externalDestinationId: string | null;
  readonly identifierNamespace: string | null;
  displayName: string;
  handle: string | null;
  accountTypeRef: string | null;
  readonly preferredDeliveryMode: ChannelDeliveryMode;
  readonly identityStatus: DestinationIdentityStatus;
  readonly identityEvidenceRefs: readonly string[];
  registrationStatus: 'active' | 'archived';
  readonly registeredAt: string;
  readonly lastIdentityCheckAt: string | null;
  readonly configuredTimezone?: string | null;
  readonly origin: ChannelDataOrigin;
}

export type DuplicateDetectionClassification =
  | 'confirmed-duplicate'
  | 'possible-duplicate'
  | 'distinct-destination'
  | 'insufficient-identity-evidence';

export interface DuplicateDestinationAssessment {
  readonly candidateLabel: string;
  readonly matchedDestinationId: string | null;
  readonly classification: DuplicateDetectionClassification;
  readonly reasonCodes: readonly string[];
  readonly explanation: string;
  readonly autoMergePermitted: false;
}

export interface IdentityReplacementAssessment {
  readonly previousDestinationId: string;
  readonly previousExternalId: string | null;
  readonly candidateExternalId: string | null;
  readonly namespaceMatch: boolean;
  readonly outcome:
    'same-identity-verified' | 'blocked-identity-mismatch' | 'unverified-manual-identity';
  readonly reasonCodes: readonly string[];
  readonly explanation: string;
  readonly allowedOptions: readonly (
    | 'keep-original-destination'
    | 'review-identity-mismatch'
    | 'register-separate-destination'
    | 'prepare-reviewed-migration-proposal'
  )[];
}

// ---------------------------------------------------------------------------
// 28.4 – 28.7 Connection Lifecycle, Destination Links, Grants & Credential Status
// ---------------------------------------------------------------------------

export type ConnectionLifecycle =
  | 'not-connected'
  | 'pending'
  | 'identity-review-required'
  | 'connected'
  | 'revalidation-required'
  | 'expired'
  | 'revoked'
  | 'disconnected'
  | 'unknown';

export type TransientAuthorizationAttemptOutcome =
  'idle' | 'granted' | 'partially-granted' | 'denied' | 'cancelled' | 'expired' | 'unknown';

export interface ChannelConnection {
  readonly id: string;
  readonly platformRef: string;
  readonly externalIdentityRef: string | null;
  readonly adapterRevisionRef: string | null;
  readonly method: ConnectionMethod;
  lifecycle: ConnectionLifecycle;
  readonly lastTransientAttempt?: TransientAuthorizationAttemptOutcome;
  readonly credentialStatusRef: string | null;
  readonly createdAt: string;
  lastVerifiedAt: string | null;
  readonly origin: ChannelDataOrigin;
}

export interface ConnectionDestinationLink {
  readonly id: string;
  readonly connectionRef: string;
  readonly destinationRef: string;
  readonly destinationRole: string;
  readonly grantRefs: readonly string[];
  readonly isPrimaryRoute: boolean;
  readonly evidenceRefs: readonly string[];
  status: 'active' | 'restricted' | 'suspended' | 'unverified';
  readonly observedAt: string;
}

export interface AuthorizationGrantRef {
  readonly id: string;
  readonly connectionRef: string;
  readonly platformRef: string;
  readonly requestedScopeRefs: readonly string[];
  readonly grantedScopeRefs: readonly string[];
  readonly evidenceRefs: readonly string[];
  status: GrantStatus;
  readonly observedAt: string;
  readonly expiresAt: string | null;
  readonly origin: ChannelDataOrigin;
}

export interface CredentialStatusProjection {
  readonly id: string;
  readonly connectionRef: string;
  state: 'valid' | 'expired' | 'revoked' | 'missing' | 'unknown' | 'not-required';
  readonly checkedAt: string | null;
  readonly expiresAt: string | null; // null renders explicitly as 'Not reported' (Section 15.5)
  readonly origin: ChannelDataOrigin;
}

// ---------------------------------------------------------------------------
// 28.8 Workspace Channel Binding (Multi-Dimensional — Section 21.1)
// ---------------------------------------------------------------------------

export interface WorkspaceChannelBinding {
  readonly id: string;
  readonly workspaceId: string;
  readonly destinationRef: string;
  sharingPolicy: 'exclusive' | 'explicitly-shared';
  accessLevel: 'full-allowed-ops' | 'read-only' | 'restricted-operation-set';
  allowedOperations: readonly ChannelOperation[];
  allowedDeliveryModes: readonly ChannelDeliveryMode[];
  readonly policyRef: string | null;
  status: 'draft' | 'active' | 'suspended' | 'revoked';
  readonly reviewEvidenceRefs: readonly string[];
  readonly revision: number;
  readonly createdAt: string;
}

// ---------------------------------------------------------------------------
// 28.9 & 28.10 Capability Evidence Ledger & Immutable Capability Snapshots
// ---------------------------------------------------------------------------

export type CapabilityEvidenceSource =
  | 'official-documentation'
  | 'provider-response'
  | 'adapter-declaration'
  | 'authorized-verification'
  | 'manual-declaration'
  | 'imported-unverified'
  | 'fixture';

export interface CapabilityEvidence {
  readonly id: string;
  readonly destinationRef: string | null;
  readonly connectionRef: string | null;
  readonly operation: ChannelOperation;
  readonly claimedAvailability: CapabilityAvailability;
  readonly evidenceSource: CapabilityEvidenceSource;
  readonly evidenceScope:
    'platform' | 'application' | 'adapter' | 'account' | 'destination' | 'grant';
  readonly sourceRefs: readonly string[];
  readonly restrictionRefs: readonly string[];
  readonly observedAt: string;
  readonly expiresAt: string | null;
  readonly limitations: readonly string[];
  readonly origin: ChannelDataOrigin;
}

export interface EvidenceConflictFinding {
  readonly destinationRef: string;
  readonly operation: ChannelOperation;
  readonly evidenceIds: readonly string[];
  readonly conflictingClaims: readonly string[];
  readonly resolutionPolicy: string;
  readonly resolvedAvailability: 'unknown' | 'restricted';
}

export interface V28CapabilitySnapshot {
  readonly id: string;
  readonly platformRef: string;
  readonly destinationRef: string;
  readonly connectionRef: string | null;
  readonly operation: ChannelOperation;
  readonly technicalAvailability: CapabilityAvailability;
  readonly grantStatus: GrantStatus;
  readonly applicationEntitlement: 'entitled' | 'review-required' | 'unverified' | 'denied';
  readonly quotaState: 'within-quota' | 'near-limit' | 'quota-exhausted' | 'not-reported';
  readonly requiredScopeRefs: readonly string[];
  readonly effectivePermissionRefs: readonly string[];
  readonly restrictionRefs: readonly string[];
  readonly applicableFormatRefs: readonly string[];
  readonly supportedDeliveryModes: readonly ChannelDeliveryMode[];
  readonly supportsManualPackagePrep: boolean;
  readonly supportsReportImport: boolean;
  readonly supportsNativeExternalScheduling: boolean;
  readonly evidenceRefs: readonly string[];
  readonly adapterRevisionRef: string | null;
  readonly requirementsRevisionRef: string | null;
  readonly observedAt: string;
  readonly expiresAt: string | null;
  readonly revision: number;
  readonly immutableFrozen: boolean;
  readonly origin: ChannelDataOrigin;
}

// ---------------------------------------------------------------------------
// 28.11 – 28.13 10-Layer Permission Intersection & Delivery Eligibility
// ---------------------------------------------------------------------------

export type PermissionLayerKind =
  | 'platform-support'
  | 'application-entitlement'
  | 'destination-role'
  | 'external-grant'
  | 'adapter-support'
  | 'workspace-binding'
  | 'governance-policy'
  | 'evidence-freshness'
  | 'operation-restriction'
  | 'action-authorization';

export interface PermissionLayerResult {
  readonly layer: PermissionLayerKind;
  readonly label: string;
  readonly mandatory: boolean;
  readonly outcome: 'pass' | 'restricted' | 'block' | 'unknown' | 'not-applicable';
  readonly reasonCodes: readonly string[];
  readonly evidenceRefs: readonly string[];
}

export type CapabilityMatrixDisplayStatus =
  'available' | 'restricted' | 'not-granted' | 'denied' | 'unsupported' | 'unknown' | 'stale';

export interface EffectivePermission {
  readonly workspaceId: string;
  readonly destinationRef: string;
  readonly connectionRef: string | null;
  readonly operation: ChannelOperation;
  readonly technicalAvailability: CapabilityAvailability;
  readonly grantStatus: GrantStatus;
  readonly evidenceFreshness: EvidenceFreshness;
  readonly workspaceAccess: 'allowed' | 'restricted' | 'denied' | 'unknown';
  readonly actionAuthorization:
    'authorized' | 'required' | 'denied' | 'expired' | 'not-applicable' | 'unknown';
  readonly destinationEligibility: 'eligible' | 'conditional' | 'blocked' | 'unknown';
  readonly displayStatus: CapabilityMatrixDisplayStatus;
  readonly routeCoherent: boolean;
  readonly layerResults: readonly PermissionLayerResult[];
  readonly reasonCodes: readonly string[];
  readonly remediationProposals: readonly string[];
  readonly evaluatedAt: string;
}

export interface DeliveryEligibility {
  readonly destinationRef: string;
  readonly workspaceId: string;
  readonly mode: ChannelDeliveryMode;
  readonly connectionRef: string | null;
  readonly outcome: 'eligible' | 'conditional' | 'blocked' | 'unknown';
  readonly prerequisiteRefs: readonly string[];
  readonly evidenceRefs: readonly string[];
  readonly reasonCodes: readonly string[];
  readonly limitations: readonly string[];
  readonly remediation: readonly string[];
  readonly requiresHumanAction: boolean;
  readonly requiresReleaseReview: boolean;
  readonly evaluatedAt: string;
}

// ---------------------------------------------------------------------------
// 15.3–15.5 Connection Health Passport & Freshness Clock
// ---------------------------------------------------------------------------

export type DerivedConnectionHealthCategory =
  | 'operational-for-selected-operation'
  | 'connected-with-restrictions'
  | 'attention-required'
  | 'revalidation-required'
  | 'blocked-for-selected-operation'
  | 'disconnected'
  | 'unknown';

export interface ConnectionHealthPassport {
  readonly destinationRef: string;
  readonly connectionRef: string | null;
  readonly selectedOperation: ChannelOperation;
  readonly category: DerivedConnectionHealthCategory;
  readonly headlineAssessment: string;
  readonly dimensions: {
    readonly destinationRegistration: 'active' | 'archived';
    readonly identityVerification: DestinationIdentityStatus;
    readonly connectionLifecycle: ConnectionLifecycle;
    readonly credentialValidity: CredentialStatusProjection['state'];
    readonly externalGrantStatus: GrantStatus;
    readonly workspaceBindingState: WorkspaceChannelBinding['status'] | 'unassigned';
    readonly evidenceFreshness: EvidenceFreshness;
    readonly operationAvailability: CapabilityMatrixDisplayStatus;
    readonly preferredDeliveryEligibility: DeliveryEligibility['outcome'];
  };
  readonly freshnessClock: {
    readonly lastIdentityVerification: string;
    readonly lastCapabilityObservation: string;
    readonly lastConnectionInspection: string;
    readonly knownCredentialExpiration: string; // 'Not reported' when null
    readonly nextRecommendedReview: string;
  };
  readonly unaffectedOperations: readonly ChannelOperation[];
  readonly restrictedOrBlockedOperations: readonly ChannelOperation[];
}

// ---------------------------------------------------------------------------
// 28.14 Capability Drift, Permission Scope Diff & Minimization Advisor
// ---------------------------------------------------------------------------

export type CapabilityDriftKind =
  | 'permission'
  | 'role'
  | 'account-type'
  | 'api'
  | 'policy'
  | 'quota'
  | 'adapter'
  | 'identity'
  | 'freshness';

export interface CapabilityDrift {
  readonly id: string;
  readonly destinationRef: string;
  readonly previousSnapshotRef: string;
  readonly currentSnapshotRef: string;
  readonly operation: ChannelOperation;
  readonly kind: CapabilityDriftKind;
  readonly previousValue: string;
  readonly currentValue: string;
  readonly change:
    | 'added'
    | 'removed'
    | 'expanded'
    | 'reduced'
    | 'restriction-changed'
    | 'expired'
    | 'unchanged'
    | 'unknown'
    | 'incomparable';
  readonly explanation: string;
  readonly confirmedCauseRef: string | null; // null -> 'Unknown cause (not inferred)'
  readonly evidenceRefs: readonly string[];
  readonly recommendedNextStep: string;
  readonly detectedAt: string;
}

export interface PermissionScopeDiffReport {
  readonly connectionRef: string;
  readonly destinationRef: string;
  readonly requestedScopes: readonly string[];
  readonly grantedScopes: readonly string[];
  readonly missingRequestedScopes: readonly string[];
  readonly effectiveScopesAfterPolicy: readonly string[];
  readonly minimizationFindings: readonly {
    readonly scopeRef: string;
    readonly reason: string;
    readonly saferAlternative: string;
  }[];
}

// ---------------------------------------------------------------------------
// 28.15 Connection Impact Report, Shared Grant Blast Radius & Data Availability
// ---------------------------------------------------------------------------

export interface ConnectionImpactItem {
  readonly ownerModule:
    | 'distribution'
    | 'publishing'
    | 'calendar'
    | 'audience'
    | 'analyze'
    | 'competitors'
    | 'ai-system'
    | 'operations';
  readonly affectedEntityRef: string;
  readonly entityLabel: string;
  readonly operation: ChannelOperation | null;
  readonly dependency: 'mandatory' | 'optional' | 'alternative-route' | 'historical' | 'unknown';
  readonly impact:
    | 'blocked'
    | 'revalidation-required'
    | 'potential-data-gap'
    | 'review-required'
    | 'unaffected'
    | 'unknown';
  readonly reasonCodes: readonly string[];
  readonly alternativeRouteRefs: readonly string[];
}

export interface ConnectionImpactReport {
  readonly id: string;
  readonly connectionRef: string | null;
  readonly workspaceId: string;
  readonly triggerKind:
    | 'disconnect'
    | 'external-revocation'
    | 'credential-expiry'
    | 'permission-loss'
    | 'account-type-change'
    | 'workspace-suspension'
    | 'adapter-removal'
    | 'identity-mismatch'
    | 'stale-evidence';
  readonly triggerRef: string;
  readonly affectedOperations: readonly ChannelOperation[];
  readonly unaffectedOperations: readonly ChannelOperation[];
  readonly affectedDestinationRefs: readonly string[];
  readonly hiddenForeignWorkspaceDependencyCount: number;
  readonly items: readonly ConnectionImpactItem[];
  readonly evidenceRefs: readonly string[];
  readonly severity: 'critical' | 'high' | 'medium' | 'low' | 'unknown';
  readonly limitations: readonly string[];
  readonly generatedAt: string;
}

export type DataCollectionDomain =
  | 'native-analytics'
  | 'native-account-metrics'
  | 'comment-retrieval'
  | 'community-interactions'
  | 'publication-status-retrieval'
  | 'public-observation-imports';

export interface DataCollectionAvailabilityEntry {
  readonly destinationRef: string;
  readonly domain: DataCollectionDomain;
  readonly label: string;
  readonly status:
    | 'current-access-available'
    | 'access-restricted'
    | 'permission-missing'
    | 'connection-unavailable'
    | 'capability-unsupported'
    | 'evidence-stale'
    | 'data-import-required'
    | 'unknown';
  readonly historicalSnapshotsPreserved: true;
  readonly explanation: string;
}

// ---------------------------------------------------------------------------
// 9. Account Topology Atlas Graph Projection
// ---------------------------------------------------------------------------

export type TopologyNodeKind =
  | 'platform'
  | 'external-identity'
  | 'account'
  | 'destination'
  | 'connection'
  | 'authorization-grant'
  | 'workspace-binding'
  | 'adapter-route';

export type TopologyEdgeKind =
  | 'identity-controls-destination'
  | 'connection-exposes-destination'
  | 'connection-references-grant'
  | 'binding-permits-workspace-access'
  | 'destination-depends-on-connection'
  | 'adapter-supports-operation';

export interface TopologyAtlasNode {
  readonly id: string;
  readonly kind: TopologyNodeKind;
  readonly label: string;
  readonly subtitle: string;
  readonly statusBadge: string;
  readonly columnIndex: number; // 0..4 deterministic layout column
  readonly evidenceRefs: readonly string[];
  readonly restrictedForeignSummary?: string;
}

export interface TopologyAtlasEdge {
  readonly id: string;
  readonly fromNodeId: string;
  readonly toNodeId: string;
  readonly kind: TopologyEdgeKind;
  readonly label: string;
  readonly status: 'active' | 'restricted' | 'stale-or-expired';
}

// ---------------------------------------------------------------------------
// 20, 22, 23, 26, 28.16 Recovery, Disconnect/Revoke, Test Lab, Migration & Wizard
// ---------------------------------------------------------------------------

export interface ConnectionRecoveryProposal {
  readonly id: string;
  readonly destinationRef: string;
  readonly connectionRef: string | null;
  readonly action:
    | 'inspect'
    | 'refresh-preview'
    | 'reauthorize-preview'
    | 'change-binding'
    | 'replace-connection'
    | 'disconnect-preview'
    | 'revoke-preview'
    | 'migrate-adapter'
    | 'review-manual-delivery';
  readonly requestedScopeRefs: readonly string[];
  readonly newlyExpandedScopeRefs: readonly string[];
  readonly impactReportRef: string | null;
  readonly identityCheck: IdentityReplacementAssessment;
  readonly resumesBlockedExecutionAutomatically: false;
  readonly contactsExternalProvider: false;
  readonly evidenceRefs: readonly string[];
  readonly reasonCodes: readonly string[];
  status: 'draft' | 'under-review' | 'approved-in-simulation' | 'rejected' | 'superseded';
  readonly requiresHumanReview: boolean;
}

export interface DisconnectOrRevokePreview {
  readonly kind: 'local-disconnect' | 'simulated-external-revocation';
  readonly connectionRef: string;
  readonly affectedDestinationRefs: readonly string[];
  readonly visibleWorkspaceIds: readonly string[];
  readonly hiddenForeignWorkspaceCount: number;
  readonly sharedGrantRefs: readonly string[];
  readonly alternativeRouteRefs: readonly string[];
  readonly preservedPublicationRecordRefs: readonly string[];
  readonly unresolvedUnknownPublicationRefs: readonly string[];
  readonly contactsExternalProvider: false;
  readonly revokesRealExternalToken: false;
  readonly disclosure: string;
}

export interface ConnectionTestCaseResult {
  readonly id: string;
  readonly checkName: string;
  readonly outcome:
    | 'passed-locally'
    | 'failed-locally'
    | 'warning'
    | 'not-applicable'
    | 'not-testable-in-frontend'
    | 'requires-external-verification';
  readonly summary: string;
  readonly evidenceRefs: readonly string[];
}

export interface AdapterMigrationPreview {
  readonly id: string;
  readonly destinationRef: string;
  readonly candidateDestinationExternalId: string | null;
  readonly fromConnectionRef: string;
  readonly toConnectionRef: string;
  readonly fromAdapterRef: string | null;
  readonly toAdapterRef: string | null;
  readonly identityConsistent: boolean;
  readonly permissionExpansionScopes: readonly string[];
  readonly dependentReleaseRefs: readonly string[];
  readonly unresolvedAttemptRefs: readonly string[];
  readonly transfersExistingReleaseAuthorizationSilently: false;
  readonly outcome: 'migration-preview-eligible' | 'migration-blocked';
  readonly reasonCodes: readonly string[];
  readonly notes: string;
}

export interface ConnectionAdvisorRecommendation {
  readonly id: string;
  readonly contextualRole:
    | 'Channel Integration Advisor'
    | 'Capability Analyst'
    | 'Permission Critic'
    | 'Connection Reliability Advisor'
    | 'Delivery Route Advisor'
    | 'Dependency Analyst';
  readonly canonicalAgentRef: string;
  readonly observedProblem: string;
  readonly affectedDestinationRef: string;
  readonly affectedOperation: ChannelOperation | null;
  readonly unaffectedCapabilitiesSummary: string;
  readonly supportingEvidenceRefs: readonly string[];
  readonly alternativeExplanations: readonly string[];
  readonly recommendedAction: string;
  readonly permissionImplications: string;
  readonly downstreamImpact: string;
  readonly limitations: string;
  readonly authorityLabel: 'Proposal only — Zero autonomous external action';
}

export interface WizardDiscoveredCandidate {
  readonly candidateId: string;
  readonly platformRef: string;
  readonly displayName: string;
  readonly handle: string;
  readonly externalDestinationId: string | null;
  readonly identifierNamespace: string | null;
  readonly accountType: string;
}

export interface ConnectionWizardDraftState {
  step: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  platformRef: string;
  expectedDestinationType: string;
  requestedOperations: ChannelOperation[];
  includeManualPackagePrep: boolean;
  method: ConnectionMethod;
  simulatedAuthOutcome: TransientAuthorizationAttemptOutcome;
  discoveredCandidates: WizardDiscoveredCandidate[];
  selectedCandidateId: string;
  manualCustomName: string;
  manualCustomHandle: string;
  targetWorkspaceId: string;
  sharingPolicy: WorkspaceChannelBinding['sharingPolicy'];
  accessLevel: WorkspaceChannelBinding['accessLevel'];
  reconnectingExistingDestinationId: string | null;
}

// ---------------------------------------------------------------------------
// 31. Provider-Neutral Mock Adapter Contract
// ---------------------------------------------------------------------------

export interface ChannelConnectionAdapter {
  readonly adapterId: string;
  readonly platformRef: string;
  readonly adapterMeta: ChannelAdapterInterface;
  discoverDestinations(connectionRef: string): readonly V28ChannelDestination[];
  discoverCapabilities(
    connectionRef: string,
    destinationRef: string,
  ): readonly V28CapabilitySnapshot[];
  inspectConnection(connectionRef: string): CredentialStatusProjection | undefined;
  previewReauthorization(connectionRef: string, destinationRef: string): ConnectionRecoveryProposal;
  previewDisconnect(connectionRef: string): ConnectionImpactReport;
}

export interface ConnectedChannelsV28Dataset {
  externalIdentities: ExternalIdentityRef[];
  destinations: V28ChannelDestination[];
  connections: ChannelConnection[];
  connectionLinks: ConnectionDestinationLink[];
  grants: AuthorizationGrantRef[];
  credentialProjections: CredentialStatusProjection[];
  workspaceBindings: WorkspaceChannelBinding[];
  capabilityEvidence: CapabilityEvidence[];
  historicalSnapshots: V28CapabilitySnapshot[];
  currentSnapshots: V28CapabilitySnapshot[];
  recoveryProposals: ConnectionRecoveryProposal[];
  advisorRecommendations: readonly ConnectionAdvisorRecommendation[];
  wizardDiscoveryCatalog: readonly WizardDiscoveredCandidate[];
}

export type V28Decision<T extends string = string> = ChannelsDecisionAssessment<T>;
