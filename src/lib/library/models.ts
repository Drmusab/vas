export type ID = string;

export type MediaType = 'video' | 'image' | 'audio' | 'graphics' | 'archive' | 'other';

export type FileAvailability =
  'online' | 'offline' | 'missing' | 'verifying' | 'corrupt' | 'unknown';

export type IntegrityState = 'verified' | 'unverified' | 'mismatch' | 'stale' | 'unknown';

export type StorageKind = 'local' | 'removable' | 'nas' | 'cloud';

export type RenditionKind = 'proxy' | 'thumbnail' | 'waveform' | 'preview';

export type AssetLifecycleState = 'active' | 'archived' | 'retired';

export type ProvenanceOriginKind =
  'human-created' | 'ai-generated' | 'ai-assisted' | 'synthetic-reconstruction' | 'unknown';

export type RightsStatus = 'UNKNOWN' | 'DOCUMENTED' | 'RESTRICTED' | 'EXPIRED' | 'CLEARED_FOR_USE';

export type DuplicateRelationKind =
  | 'exact-duplicate'
  | 'same-logical-asset'
  | 'different-version'
  | 'near-duplicate'
  | 'independent-licensed-copy';

export type DuplicateDisposition =
  'pending' | 'keep-both' | 'rejected' | 'redundant-copy-proposed' | 'deferred';

export type RelinkClassification =
  'verified-content-match' | 'strong-candidate' | 'ambiguous-candidate' | 'rejected-candidate';

export type IngestPlacementMode = 'reference-in-place' | 'managed-copy';

export type IngestMode = 'reference-in-place' | 'managed-copy' | 'verified-ingest';

export type AssetOperationKind =
  | 'ingest'
  | 'transfer'
  | 'relink'
  | 'duplicate-review'
  | 'integrity-check'
  | 'rendition'
  | 'archive';

export type AssetOperationState =
  'draft' | 'queued' | 'running' | 'awaiting-review' | 'succeeded' | 'failed' | 'cancelled';

export type LibraryCategoryFilter = 'all' | MediaType;
export type BrowserViewMode = 'grid' | 'list' | 'storage';
export type LibrarySortKey = 'updated' | 'name' | 'size' | 'usage' | 'availability' | 'type';
export type InspectorTab =
  'overview' | 'versions' | 'rights' | 'storage' | 'dependencies' | 'activity';

export type ExplorerStatusView =
  | 'all'
  | 'recent-imports'
  | 'missing-offline'
  | 'rights-review'
  | 'archived'
  | 'needs-integrity'
  | 'duplicate-candidates';

export type DownstreamModule =
  | 'Media Intelligence'
  | 'Studio'
  | 'Storyboard'
  | 'Shot List'
  | 'Research Lab'
  | 'Transcript'
  | 'Story Intelligence'
  | 'Script'
  | 'Series Studio'
  | 'Blueprint'
  | 'Runway'
  | 'Readiness'
  | 'Channels';

export interface LibraryWorkspaceMeta {
  id: ID;
  name: string;
  genre: string;
  description: string;
}

export interface LibraryProjectMeta {
  id: ID;
  workspaceId: ID;
  name: string;
  code: string;
  seasonLabel?: string;
  intendedUse: string;
  platform: string;
  territory: string;
  commercialUse: boolean;
}

export interface TechnicalMediaMetadata {
  containerFormat: string;
  codec?: string;
  resolution?: string;
  frameRate?: string;
  durationSec?: number;
  sampleRateHz?: number;
  channels?: string;
  colorSpace?: string;
  bitDepth?: string;
}

export interface CanonicalMetadata {
  id: ID;
  assetId: ID;
  originalFilename: string;
  description: string;
  notes: string;
  language?: string;
  direction?: 'ltr' | 'rtl' | 'auto';
  customFields: Record<string, string>;
  technical: TechnicalMediaMetadata;
}

export interface AssetRecord {
  id: ID;
  workspaceId: ID;
  displayName: string;
  mediaType: MediaType;
  currentVersionId: ID;
  canonicalMetadataId: ID;
  tags: string[];
  lifecycleState: AssetLifecycleState;
  thumbnailPath?: string;
  recentImport?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AssetVersion {
  id: ID;
  assetId: ID;
  versionLabel: string;
  parentVersionId?: ID;
  summary: string;
  createdAt: string;
  contentFingerprint?: string;
  technicalOverrides?: Partial<TechnicalMediaMetadata>;
}

export type FileOwnerRef =
  | {
      kind: 'original';
      assetVersionId: ID;
    }
  | {
      kind: 'rendition';
      renditionId: ID;
    };

export interface FileInstance {
  id: ID;
  owner: FileOwnerRef;
  storageLocationId: ID;
  relativePath: string;
  sizeBytes: number;
  sha256?: string;
  availability: FileAvailability;
  integrityState: IntegrityState;
  lastVerifiedAt?: string;
  historicalPaths?: string[];
}

export interface StorageLocation {
  id: ID;
  workspaceId: ID;
  kind: StorageKind;
  providerId: ID;
  displayName: string;
  connectivity: 'online' | 'offline' | 'unknown';
  failureDomain: string;
  usedBytes?: number;
  capacityBytes?: number;
  lastObservedAt?: string;
  pathAdapterStatus: 'unavailable-frontend-only';
}

export interface AssetRendition {
  id: ID;
  sourceVersionId: ID;
  kind: RenditionKind;
  label: string;
  formatLabel: string;
  generatorVersion?: string;
  createdAt: string;
}

export type VersionBinding =
  | {
      kind: 'pinned';
      assetVersionId: ID;
    }
  | {
      kind: 'follow-current';
    };

export type DependencyCategory =
  | 'asset-level'
  | 'version-pinned'
  | 'follow-current'
  | 'temporal-segment'
  | 'rendition'
  | 'deliverable'
  | 'rights-sensitive'
  | 'derived-index';

export interface AssetUsageReference {
  id: ID;
  assetId: ID;
  workspaceId: ID;
  projectId: ID;
  module: DownstreamModule;
  entityId: ID;
  entityRevisionId?: ID;
  versionBinding: VersionBinding;
  category: DependencyCategory;
  contextLabel?: string;
  timecodeRange?: string;
  brokenReason?: string;
  transitiveConsumerIds?: ID[];
}

export interface AssetCollection {
  id: ID;
  workspaceId: ID;
  name: string;
  description: string;
  locked?: boolean;
  createdAt: string;
}

export interface CollectionMembership {
  id: ID;
  collectionId: ID;
  assetId: ID;
  addedAt: string;
}

export interface AssetApprovalReference {
  id: ID;
  assetId: ID;
  assetVersionId: ID;
  projectId: ID;
  module: DownstreamModule;
  contextLabel: string;
  approvedAt: string;
  approvedBy: string;
}

export interface AssetProvenance {
  id: ID;
  assetId: ID;
  originKind: ProvenanceOriginKind;
  source: string;
  creatorOrOwner: string;
  originalProvider: string;
  acquisitionMethod: string;
  acquisitionDate: string;
  attributionRequirement?: string;
  reviewNotes?: string;
}

export interface LicenseRecord {
  id: ID;
  assetId: ID;
  assetVersionId?: ID;
  provenanceSource: string;
  licenseType: string;
  allowedScopes: string[];
  allowedPlatforms?: string[];
  allowedTerritories?: string[];
  commercialAllowed?: boolean;
  restrictions: string[];
  validFrom?: string;
  expiresAt?: string;
  proofRef?: ID;
  documentationOnly?: boolean;
}

export type AssetRightsPassport = LicenseRecord;

export interface AssetUsageContext {
  workspaceId: ID;
  projectId: ID;
  assetId: ID;
  assetVersionId: ID;
  intendedUse: string;
  platform?: string;
  territory?: string;
  commercialUse?: boolean;
  evaluationDate: string;
}

export interface RightsEvaluation {
  context: AssetUsageContext;
  status: RightsStatus;
  applicableRightsRecordIds: ID[];
  reasons: string[];
  restrictions: string[];
  requiresReview: boolean;
}

export interface FileVerificationReceipt {
  id: ID;
  fileInstanceId: ID;
  assetId: ID;
  assetVersionId: ID;
  expectedSha256?: string;
  observedSha256?: string;
  method: string;
  timestamp: string;
  result: 'verified' | 'mismatch' | 'unavailable' | 'needs-review';
  provenance: string;
  simulated: true;
  note: string;
}

export interface IngestFixtureSource {
  id: ID;
  workspaceId: ID;
  displayName: string;
  filename: string;
  relativePath: string;
  mediaType: MediaType;
  sizeBytes: number;
  sha256?: string;
  observedDestinationSha256?: string;
  sourceStorageId: ID;
  sourceAvailable: boolean;
  thumbnailPath?: string;
  technical: TechnicalMediaMetadata;
  suggestedLicenseType?: string;
  knownRights: boolean;
  provenanceSource: string;
  originKind: ProvenanceOriginKind;
  note: string;
}

export interface IngestPlan {
  id: ID;
  workspaceId: ID;
  sourceId: ID;
  mode: IngestMode;
  placementStrategy: IngestPlacementMode;
  verificationRequired: boolean;
  displayName: string;
  targetStorageId: ID;
  collectionId?: ID;
  tags: string[];
  licenseDecision: 'unknown' | 'documented' | 'cleared-internal';
  matchedExistingAssetIds: ID[];
  duplicateReviewAcknowledged: boolean;
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface IngestReceipt {
  id: ID;
  planId: ID;
  workspaceId: ID;
  assetId?: ID;
  assetVersionId?: ID;
  fileInstanceId?: ID;
  mode: IngestMode;
  status: 'succeeded' | 'failed' | 'cancelled';
  timestamp: string;
  simulated: true;
  summary: string;
  errorMessage?: string;
}

export interface StorageTransferPlan {
  id: ID;
  workspaceId: ID;
  assetId: ID;
  assetVersionId: ID;
  fileInstanceId: ID;
  action: 'copy' | 'move' | 'remove';
  targetStorageId?: ID;
  valid: boolean;
  blocked: boolean;
  errors: string[];
  warnings: string[];
  remainingOriginals: number;
  remainingReachableOriginals: number;
  remainingVerifiedOriginals: number;
}

export interface RelinkCandidate {
  id: ID;
  workspaceId: ID;
  missingFileInstanceId: ID;
  assetId: ID;
  expectedVersionId: ID;
  storageLocationId: ID;
  relativePath: string;
  filename: string;
  sizeBytes: number;
  sha256?: string;
  format: string;
  durationSec?: number;
  resolution?: string;
  historicalPathMatch?: boolean;
  note: string;
}

export interface RelinkEvaluation {
  candidate: RelinkCandidate;
  classification: RelinkClassification;
  evidence: string[];
  mismatches: string[];
  versionCompatible: boolean;
  canConfirmRelink: boolean;
  requiresNewVersionInstead: boolean;
}

export interface RelinkDecision {
  id: ID;
  workspaceId: ID;
  assetId: ID;
  assetVersionId: ID;
  fileInstanceId: ID;
  candidateId: ID;
  previousPath: string;
  nextPath: string;
  classification: RelinkClassification;
  decision: 'confirmed-simulated' | 'rejected' | 'proposed-new-version';
  timestamp: string;
  simulated: true;
  note: string;
}

export interface DuplicateRelationship {
  id: ID;
  workspaceId: ID;
  kind: DuplicateRelationKind;
  assetAId: ID;
  assetBId: ID;
  fileInstanceAId?: ID;
  fileInstanceBId?: ID;
  evidence: string[];
  rightsDiffer: boolean;
  heuristicNote?: string;
  disposition: DuplicateDisposition;
  reviewedAt?: string;
}

export interface DependencyImpactReport {
  assetId: ID;
  operation:
    | 'change-current-version'
    | 'replace-media'
    | 'move-file'
    | 'remove-file'
    | 'archive'
    | 'retire'
    | 'remove-rendition'
    | 'change-rights'
    | 'relink';
  directlyAffected: AssetUsageReference[];
  transitiveAffectedIds: ID[];
  pinnedUnaffected: AssetUsageReference[];
  needsReResolution: AssetUsageReference[];
  brokenReferences: AssetUsageReference[];
  staleIndexReferences: AssetUsageReference[];
  rightsReevaluationRequired: AssetUsageReference[];
  affectedStudioReferences: AssetUsageReference[];
  requiredConfirmations: string[];
  unknownCoverageWarnings: string[];
  safeToProceed: boolean;
}

export interface ArchiveProposal {
  assetId: ID;
  action: 'archive' | 'retire' | 'restore';
  valid: boolean;
  warnings: string[];
  impact: DependencyImpactReport;
  preservesIdentity: true;
  preservesReferences: true;
  preservesRights: true;
}

export interface AssetOperation {
  id: ID;
  workspaceId: ID;
  kind: AssetOperationKind;
  label: string;
  targetIds: ID[];
  state: AssetOperationState;
  simulated: true;
  stepIndex: number;
  totalSteps: number;
  progress: number;
  attempt: number;
  createdAt: string;
  errorMessage?: string;
  receiptId?: ID;
  payloadSummary?: string;
}

export interface OperationReceipt {
  id: ID;
  operationId: ID;
  workspaceId: ID;
  kind: AssetOperationKind;
  targetIds: ID[];
  outcome: 'succeeded' | 'failed' | 'cancelled';
  timestamp: string;
  simulated: true;
  summary: string;
}

export interface PortabilityFileEntry {
  fileInstanceId: ID;
  storageLocationId: ID;
  relativePath: string;
  sizeBytes: number;
  sha256?: string;
  availability: FileAvailability;
  integrityState: IntegrityState;
  isRendition: boolean;
  referencedByAssetIds: ID[];
  referencedByVersionIds: ID[];
}

export interface ProjectPortabilityManifest {
  schemaVersion: '1.0';
  manifestRevision: string;
  generatedAt: string;
  simulatedManifestOnly: true;
  notPackedOrTransferredNotice: string;
  workspaceId: ID;
  projectId: ID;
  projectName: string;
  mode: 'originals-required' | 'proxy-only-preview';
  requiredAssetIds: ID[];
  requiredVersionIds: ID[];
  pinnedReferences: {
    usageId: ID;
    module: DownstreamModule;
    entityId: ID;
    assetId: ID;
    assetVersionId: ID;
  }[];
  deduplicatedFiles: PortabilityFileEntry[];
  renditionRefs: {
    renditionId: ID;
    sourceVersionId: ID;
    kind: RenditionKind;
    available: boolean;
  }[];
  missingFiles: { assetId: ID; versionId: ID; fileInstanceId: ID; relativePath: string }[];
  offlineFiles: { assetId: ID; versionId: ID; fileInstanceId: ID; storageName: string }[];
  rightsRestrictions: {
    assetId: ID;
    displayName: string;
    status: RightsStatus;
    reasons: string[];
  }[];
  nonPortableItems: { assetId: ID; displayName: string; reason: string }[];
  unresolvedReferences: { usageId: ID; module: DownstreamModule; entityId: ID; reason: string }[];
  estimatedKnownTransferBytes: number;
  unknownSizeCount: number;
  warnings: string[];
}

export interface CrossModuleHandoffPreview {
  id: ID;
  workspaceId: ID;
  projectId: ID;
  targetModule: DownstreamModule;
  targetRoute: string;
  assetId: ID;
  assetDisplayName: string;
  assetVersionId: ID;
  versionBinding: VersionBinding;
  rightsContextStatus: RightsStatus;
  availabilityStatus: FileAvailability;
  indexStaleSignal?: boolean;
  warnings: string[];
  dispatched: false;
  uiPreviewOnlyNotice: string;
  generatedAt: string;
}

export interface LibrarySkillAdapter {
  requestedId: string;
  skillId: string;
  name: string;
  integrationRole: string;
  lifecycleStage: string;
  registryStatus: string;
  auditStatus: string;
  findingCount: number;
  scriptCount: number;
  connectionStatus: 'Skill Adapter — Not Connected';
  executable: false;
  inputContract: string;
  outputContract: string;
  limitations: string;
}

export interface LibraryAdvisorInsight {
  id: ID;
  category:
    'relink' | 'duplicates' | 'missing' | 'resilience' | 'rights' | 'portability' | 'versions';
  severity: 'info' | 'warning' | 'critical';
  title: string;
  detail: string;
  assetId?: ID;
  actionLabel?: string;
}

export interface LibraryActivityEntry {
  id: ID;
  workspaceId: ID;
  assetId?: ID;
  label: string;
  kind: 'metadata' | 'version' | 'storage' | 'rights' | 'operation' | 'relink' | 'collection';
  timestamp: string;
  simulated: boolean;
}

export interface LibraryWorkspaceDataset {
  schemaVersion: 1;
  workspaces: LibraryWorkspaceMeta[];
  projects: LibraryProjectMeta[];
  assets: AssetRecord[];
  metadata: CanonicalMetadata[];
  versions: AssetVersion[];
  renditions: AssetRendition[];
  storageLocations: StorageLocation[];
  fileInstances: FileInstance[];
  collections: AssetCollection[];
  memberships: CollectionMembership[];
  approvals: AssetApprovalReference[];
  provenances: AssetProvenance[];
  licenses: LicenseRecord[];
  usages: AssetUsageReference[];
  verificationReceipts: FileVerificationReceipt[];
  ingestSources: IngestFixtureSource[];
  ingestReceipts: IngestReceipt[];
  relinkCandidates: RelinkCandidate[];
  relinkDecisions: RelinkDecision[];
  duplicates: DuplicateRelationship[];
  operations: AssetOperation[];
  operationReceipts: OperationReceipt[];
  activity: LibraryActivityEntry[];
}
