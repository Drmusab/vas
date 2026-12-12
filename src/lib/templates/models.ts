export type ID = string;

export type TemplateEngine = 'vas-native' | 'adobe-mogrt' | 'fusion-macro' | 'external';

export type TemplateLifecycle = 'draft' | 'published' | 'deprecated' | 'archived';

export type TemplateArtifactKind =
  | 'composition'
  | 'motion-graphics'
  | 'scene-composition'
  | 'preset-reference'
  | 'caption-template'
  | 'brand-package'
  | 'project-template-reference'
  | 'external-package';

export type TemplateSourceKind = 'official' | 'imported' | 'team' | 'personal';

export type AspectRatio = '16:9' | '9:16' | '1:1';

export type PreviewPresentationKind =
  'local-parameter-preview' | 'demo-preview' | 'poster' | 'unavailable';

export type TemplateCapability =
  'catalog' | 'preview' | 'configure' | 'edit' | 'instantiate' | 'render' | 'export';

export type CompatibilityStatus =
  'compatible' | 'requires-dependencies' | 'unsupported' | 'not-verified';

export type DependencyStatus =
  'available' | 'missing' | 'incompatible' | 'restricted' | 'offline' | 'not-verified';

export type TemplateRightsOperation =
  | 'preview'
  | 'personal-use'
  | 'internal-team-use'
  | 'project-use'
  | 'commercial-production'
  | 'source-modification'
  | 'cross-project-reuse'
  | 'source-package-export'
  | 'team-distribution'
  | 'third-party-redistribution'
  | 'product-bundling';

export type TemplateRightsStatus =
  'unknown' | 'documented' | 'allowed' | 'restricted' | 'expired' | 'requires-review';

export type MigrationStatus = 'ready' | 'requires-review' | 'blocked';

export type GalleryViewMode = 'grid' | 'cards' | 'compact';
export type TemplateInspectorTab =
  'overview' | 'inputs' | 'compatibility' | 'dependencies' | 'brand' | 'usage';

export type TemplateSortKey =
  'relevance' | 'updated' | 'name' | 'usage' | 'compatibility' | 'released';

export type ExplorerQuickView =
  | 'all'
  | 'favorites'
  | 'recent'
  | 'team'
  | 'personal'
  | 'brand-locked'
  | 'update-available'
  | 'missing-dependencies'
  | 'deprecated'
  | 'archived';

export interface RevisionRef {
  entityId: ID;
  revisionId: ID;
}

export interface LibraryAssetRef {
  assetId: ID;
  assetVersionId: ID;
  renditionId?: ID;
}

export interface TemplateWorkspaceMeta {
  id: ID;
  name: string;
  genre: string;
  description: string;
}

export interface TemplateProjectMeta {
  id: ID;
  workspaceId: ID;
  name: string;
  code: string;
  targetAspectRatio: AspectRatio;
  commercialUse: boolean;
  activeBrandPolicyRef?: RevisionRef;
}

export interface TemplateCategoryMeta {
  id: ID;
  label: string;
}

export interface TemplateDefinition {
  id: ID;
  workspaceId: ID;
  ownerModule: 'studio-03l' | 'project-management' | 'brand-owner';
  name: string;
  description: string;
  productionPurpose: string;
  artifactKind: TemplateArtifactKind;
  sourceKind: TemplateSourceKind;
  author: string;
  categoryIds: ID[];
  tags: string[];
  currentPublishedVersionId?: ID;
  favorite?: boolean;
  createdAt: string;
  updatedAt: string;
}

interface InputBase {
  key: string;
  label: string;
  description?: string;
  required: boolean;
  editable: boolean;
  lockedByBrand?: boolean;
  groupId?: ID;
}

export type TemplateInput =
  | (InputBase & {
      type: 'text';
      defaultValue?: string;
      minLength?: number;
      maxLength?: number;
      multiline?: boolean;
    })
  | (InputBase & {
      type: 'number';
      defaultValue?: number;
      min?: number;
      max?: number;
      step?: number;
      unit?: string;
    })
  | (InputBase & {
      type: 'color';
      defaultValue?: string;
      allowedTokenIds?: ID[];
    })
  | (InputBase & {
      type: 'boolean';
      defaultValue?: boolean;
    })
  | (InputBase & {
      type: 'enum';
      defaultValue?: string;
      options: readonly {
        value: string;
        label: string;
      }[];
    })
  | (InputBase & {
      type: 'asset-ref';
      defaultValue?: LibraryAssetRef;
      allowedMediaTypes: readonly string[];
    });

export type TemplateOverride =
  | { key: string; type: 'text'; value: string }
  | { key: string; type: 'number'; value: number }
  | { key: string; type: 'color'; value: string }
  | { key: string; type: 'boolean'; value: boolean }
  | { key: string; type: 'enum'; value: string }
  | { key: string; type: 'asset-ref'; value: LibraryAssetRef };

export interface TemplateVersion {
  id: ID;
  templateId: ID;
  versionLabel: string;
  schemaVersion: string;
  parentVersionId?: ID;
  lifecycle: TemplateLifecycle;
  engine: TemplateEngine;
  compositionRef?: RevisionRef;
  packageAssetRef?: LibraryAssetRef;
  inputSchema: readonly TemplateInput[];
  dependencyIds: readonly ID[];
  variantIds: readonly ID[];
  brandPolicyRef?: RevisionRef;
  licenseRef?: RevisionRef;
  previewAssetRef?: LibraryAssetRef;
  previewPresentation: PreviewPresentationKind;
  previewThumbnailPath?: string;
  durationLabel: string;
  changeSummary: string;
  createdAt: string;
}

export interface TemplateVariant {
  id: ID;
  templateVersionId: ID;
  aspectRatio: AspectRatio;
  width: number;
  height: number;
  layoutRef: RevisionRef;
  safeArea?: {
    top: number;
    right: number;
    bottom: number;
    left: number;
    unit: 'px' | '%';
  };
  supportedLocales: readonly string[];
  layoutRules?: readonly string[];
  changeSummary: string;
}

export interface TemplateInstance {
  id: ID;
  workspaceId: ID;
  projectId: ID;
  locationLabel: string;
  templateId: ID;
  pinnedVersionId: ID;
  variantId?: ID;
  overrides: readonly TemplateOverride[];
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface DetachedCompositionRef {
  compositionId: ID;
  compositionRevisionId: ID;
  workspaceId: ID;
  projectId: ID;
  originTemplateId: ID;
  originVersionId: ID;
  originInstanceId: ID;
  label: string;
  detachedAt: string;
}

export interface PlannedTemplateUsage {
  id: ID;
  workspaceId: ID;
  projectId: ID;
  module: 'Series Studio' | 'Storyboard' | 'Shot List' | 'Blueprint' | 'Runway' | 'Channels';
  entityId: ID;
  label: string;
  templateId: ID;
  referencedVersionId: ID;
}

export type DependencyRequirement =
  | {
      kind: 'font';
      fontRef: ID;
      displayName: string;
      expectedVersion?: string;
    }
  | {
      kind: 'plugin';
      pluginId: ID;
      displayName: string;
      versionRequirement?: string;
    }
  | {
      kind: 'asset';
      assetRef: LibraryAssetRef;
      displayName: string;
      mediaType: string;
    }
  | {
      kind: 'runtime';
      engine: TemplateEngine;
      displayName: string;
      versionRequirement?: string;
    }
  | {
      kind: 'nested-template';
      templateId: ID;
      versionId: ID;
      displayName: string;
    }
  | {
      kind: 'brand-policy';
      policyRef: RevisionRef;
      displayName: string;
    }
  | {
      kind: 'capability';
      capabilityId: ID;
      displayName: string;
    };

export interface TemplateDependency {
  id: ID;
  templateVersionId: ID;
  required: boolean;
  requirement: DependencyRequirement;
  redistributionRights: 'eligible' | 'reference-only' | 'restricted' | 'unknown';
  approvedAlternativeId?: ID;
  approvedAlternativeLabel?: string;
}

export interface ResolvedDependency {
  dependency: TemplateDependency;
  status: DependencyStatus;
  reason: string;
  inCycle?: boolean;
}

export interface FixtureAssetCatalogEntry {
  assetId: ID;
  assetVersionId: ID;
  workspaceId: ID;
  displayName: string;
  mediaType: string;
  availability: 'online' | 'offline' | 'missing';
  rightsStatus: 'allowed' | 'restricted' | 'expired' | 'unknown';
  thumbnailPath?: string;
}

export interface DependencyInventory {
  revision: string;
  availableFonts: Record<ID, { version: string; licensed: boolean }>;
  availablePlugins: Record<ID, { version: string }>;
  supportedRuntimes: Record<
    TemplateEngine,
    { available: boolean; version?: string; verified: boolean }
  >;
  availableCapabilities: readonly ID[];
  libraryAssets: readonly FixtureAssetCatalogEntry[];
}

export interface BrandToken {
  id: ID;
  label: string;
  hex: string;
}

export interface BrandPolicyRecord {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  name: string;
  status: 'active' | 'stale' | 'missing';
  approvedColors: readonly BrandToken[];
  approvedFontIds: readonly ID[];
  lockedPropertyKeys: readonly string[];
  approvedAspectRatios: readonly AspectRatio[];
  rules: readonly string[];
}

export interface TemplateLicenseRecord {
  id: ID;
  revisionId: ID;
  templateId: ID;
  licenseType: string;
  allowedOperations: readonly TemplateRightsOperation[];
  restrictedOperations: readonly TemplateRightsOperation[];
  validFrom?: string;
  expiresAt?: string;
  proofRef?: ID;
  documentationOnly?: boolean;
  notes: string;
}

export interface TemplateRightsEvaluation {
  operation: TemplateRightsOperation;
  status: TemplateRightsStatus;
  reasons: string[];
  dependencyBlockers: string[];
  licenseId?: ID;
  proofRef?: ID;
  notice: string;
}

export interface PreflightFinding {
  id: ID;
  category:
    | 'runtime'
    | 'engine-version'
    | 'dependency'
    | 'input'
    | 'brand'
    | 'license'
    | 'asset'
    | 'variant'
    | 'reference';
  severity: 'info' | 'warning' | 'blocking';
  code: string;
  message: string;
  relatedEntityIds: ID[];
  suggestedResolution?: string;
}

export interface CapabilityResult {
  capability: TemplateCapability;
  status: CompatibilityStatus;
  basis: 'fixture' | 'local-validation' | 'unavailable';
  findingIds: ID[];
}

export interface PreflightResult {
  receiptId: ID;
  templateId: ID;
  versionId: ID;
  variantId?: ID;
  projectId: ID;
  intendedOperation: TemplateCapability;
  capabilities: CapabilityResult[];
  findings: PreflightFinding[];
  passedChecks: string[];
  blockingCount: number;
  warningCount: number;
  canInstantiate: boolean;
  canHandoff: boolean;
  evaluatedAt: string;
}

export interface SchemaChangeItem {
  key: string;
  classification:
    | 'input-added'
    | 'input-removed'
    | 'input-renamed'
    | 'type-changed'
    | 'default-changed'
    | 'became-required'
    | 'became-locked'
    | 'constraint-tightened'
    | 'variant-removed'
    | 'dependency-added'
    | 'brand-changed'
    | 'license-changed';
  breaking: boolean;
  summary: string;
}

export interface InputMigrationMapping {
  sourceKey?: string;
  targetKey?: string;
  action: 'preserve' | 'rename' | 'use-default' | 'request-value' | 'discard-with-approval';
  rationale: string;
  providedValue?: string | number | boolean;
}

export interface TemplateMigrationPlan {
  id: ID;
  instanceId: ID;
  sourceInstanceRevision: number;
  sourceVersionId: ID;
  targetVersionId: ID;
  targetVariantId?: ID;
  projectId: ID;
  dependencyInventoryRevision: string;
  brandPolicyRevision?: string;
  licenseRevision?: string;
  schemaChanges: SchemaChangeItem[];
  mappings: InputMigrationMapping[];
  proposedOverrides: TemplateOverride[];
  unresolvedInputKeys: string[];
  findings: PreflightFinding[];
  status: MigrationStatus;
  stale: boolean;
  staleReasons: string[];
}

export interface MigrationReceipt {
  id: ID;
  planId: ID;
  instanceId: ID;
  previousVersionId: ID;
  targetVersionId: ID;
  preservedKeys: string[];
  remappedKeys: string[];
  approvedDiscardedKeys: string[];
  findingCodes: string[];
  rationale: string;
  timestamp: string;
  simulated: true;
}

export interface ImportPackageFixture {
  id: ID;
  workspaceId: ID;
  label: string;
  rawJson: string;
  packageFilename: string;
  packageFingerprint: string;
  note: string;
}

export interface ImportValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  duplicateKind?:
    | 'none'
    | 'same-logical-template'
    | 'new-version-candidate'
    | 'duplicate-package-ref'
    | 'independent-imported-template';
  duplicateTargetId?: ID;
  parsed?: {
    id: string;
    name: string;
    description: string;
    artifactKind: TemplateArtifactKind;
    engine: TemplateEngine;
    versionLabel: string;
    schemaVersion: string;
    categoryIds: string[];
    inputSchema: TemplateInput[];
    tags: string[];
  };
}

export interface ImportReviewDecision {
  id: ID;
  workspaceId: ID;
  packageFilename: string;
  registeredTemplateId?: ID;
  outcome: 'registered-simulated' | 'rejected';
  timestamp: string;
  note: string;
}

export interface TemplateHandoffPreview {
  id: ID;
  workspaceId: ID;
  projectId: ID;
  templateId: ID;
  templateName: string;
  versionId: ID;
  versionLabel: string;
  artifactKind: TemplateArtifactKind;
  variantId?: ID;
  overrides: readonly TemplateOverride[];
  compositionRef?: RevisionRef;
  packageAssetRef?: LibraryAssetRef;
  dependencyIds: readonly ID[];
  brandPolicyRef?: RevisionRef;
  rightsStatus: TemplateRightsStatus;
  preflightReceiptId: ID;
  blockingFindings: string[];
  warnings: string[];
  targetModule: 'studio-03l';
  intendedOperation: 'instantiate' | 'open-authoring' | 'migrate' | 'detach';
  status: 'draft' | 'reviewed' | 'blocked';
  simulation: true;
  generatedAt: string;
}

export interface PortableDependencyEntry {
  dependencyId: ID;
  kind: DependencyRequirement['kind'];
  label: string;
  required: boolean;
  status: DependencyStatus;
  inclusionPolicy:
    | 'eligible-for-inclusion'
    | 'reference-only'
    | 'requires-review'
    | 'prohibited-from-redistribution'
    | 'unavailable';
  rationale: string;
}

export interface PortableTemplateManifest {
  schemaVersion: '1.0';
  manifestOnlyNotice: string;
  templateId: ID;
  versionId: ID;
  releaseLabel: string;
  inputSchemaVersion: string;
  artifactKind: TemplateArtifactKind;
  engine: TemplateEngine;
  compositionRef?: RevisionRef;
  packageAssetRef?: LibraryAssetRef;
  brandPolicyRef?: RevisionRef;
  licenseRef?: RevisionRef;
  inputSchema: readonly TemplateInput[];
  variants: readonly TemplateVariant[];
  dependencies: PortableDependencyEntry[];
  missingDependencies: string[];
  nonRedistributableDependencies: string[];
  compatibilityLimitations: string[];
  rightsForExport: TemplateRightsEvaluation;
  generatedAt: string;
}

export interface TemplateSkillAdapter {
  requestedId: string;
  skillId: string;
  name: string;
  role: string;
  lifecycleStage: string;
  registryStatus: string;
  quality: number;
  scriptCount: number;
  findingCount: number;
  auditStatus: string;
  mappedScripts: readonly { capability: string; script: string }[];
  connectionStatus: 'Skill Adapter — Not Connected';
  executable: false;
  limitations: string;
}

export interface TemplateAdvisorRecommendation {
  id: ID;
  role:
    | 'Template Catalog Advisor'
    | 'Compatibility Advisor'
    | 'Dependency Advisor'
    | 'Version Migration Advisor'
    | 'Brand Safety Advisor'
    | 'Studio Handoff Advisor';
  templateId: ID;
  versionId: ID;
  triggerFinding: string;
  proposedAction: string;
  rationale: string;
  requiredDependencies: string[];
  potentialImpact: string;
  reviewStatus: 'pending' | 'acknowledged' | 'dismissed';
  simulated: true;
}

export interface TemplateWorkspaceDataset {
  schemaVersion: 1;
  clockIso: string;
  workspaces: TemplateWorkspaceMeta[];
  projects: TemplateProjectMeta[];
  categories: TemplateCategoryMeta[];
  definitions: TemplateDefinition[];
  versions: TemplateVersion[];
  variants: TemplateVariant[];
  dependencies: TemplateDependency[];
  brandPolicies: BrandPolicyRecord[];
  licenses: TemplateLicenseRecord[];
  inventory: DependencyInventory;
  instances: TemplateInstance[];
  detachedCompositions: DetachedCompositionRef[];
  plannedUsages: PlannedTemplateUsage[];
  importFixtures: ImportPackageFixture[];
  importDecisions: ImportReviewDecision[];
  migrationReceipts: MigrationReceipt[];
  handoffHistory: TemplateHandoffPreview[];
}
