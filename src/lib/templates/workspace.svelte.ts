import type { LibraryStore } from '$lib/library/workspace.svelte';
import type {
  AspectRatio,
  BrandPolicyRecord,
  CompatibilityStatus,
  ExplorerQuickView,
  FixtureAssetCatalogEntry,
  GalleryViewMode,
  ID,
  InputMigrationMapping,
  LibraryAssetRef,
  MigrationReceipt,
  PortableTemplateManifest,
  PreflightResult,
  TemplateAdvisorRecommendation,
  TemplateDefinition,
  TemplateDependency,
  TemplateEngine,
  TemplateHandoffPreview,
  TemplateInspectorTab,
  TemplateInstance,
  TemplateLicenseRecord,
  TemplateLifecycle,
  TemplateMigrationPlan,
  TemplateOverride,
  TemplateRightsOperation,
  TemplateSortKey,
  TemplateSourceKind,
  TemplateVariant,
  TemplateVersion,
  TemplateWorkspaceDataset,
} from './models.ts';
import { createTemplateFixtures } from './fixtures.ts';
import {
  evaluateCompatibility,
  evaluateRightsContext,
  resolveTemplateVariant,
} from './compatibility.ts';
import { resolveDependencyGraph } from './dependencies.ts';
import { resolveEffectiveInputs, validateInputOverride } from './inputs.ts';
import {
  applyLocalMigration,
  buildMigrationPlan,
  calculateInstanceImpact,
  compareTemplateVersions,
  validateMigrationPlan,
} from './migration.ts';
import {
  buildAdvisorRecommendations,
  buildPortableManifest,
  buildStudioHandoffPreview,
  resolveTemplateSkillAdapters,
  TEMPLATES_REGISTRY_STATS,
  validateImportManifest,
} from './governance.ts';

export interface AuthoringProposalRecord {
  id: ID;
  workspaceId: ID;
  projectId: ID;
  sourceCompositionId: ID;
  proposedName: string;
  categoryId: ID;
  exposedKeys: string[];
  aspectRatios: AspectRatio[];
  createdAt: string;
  status: 'proposed-for-studio-03l';
}

export interface CatalogTemplateEntry {
  def: TemplateDefinition;
  version: TemplateVersion;
  allVersions: TemplateVersion[];
  variants: TemplateVariant[];
  aspectRatios: AspectRatio[];
  preflight: PreflightResult;
  compatibilityStatus: CompatibilityStatus;
  depGraph: ReturnType<typeof resolveDependencyGraph>;
  impact: ReturnType<typeof calculateInstanceImpact>;
  brandPolicy?: BrandPolicyRecord;
  isBrandLocked: boolean;
  hasDraftUpdate: boolean;
  hasInstanceUpdates: boolean;
  hasMissingDeps: boolean;
  hasRightsReview: boolean;
  relevanceScore: number;
}

export function derivePreflightStatus(preflight: PreflightResult): CompatibilityStatus {
  const inst = preflight.capabilities.find((c) => c.capability === 'instantiate');
  if (inst) return inst.status;
  if (preflight.blockingCount > 0) return 'requires-dependencies';
  return 'compatible';
}

interface TemplateUndoSnapshot {
  label: string;
  definitions: TemplateDefinition[];
  instances: TemplateInstance[];
  sandboxOverridesByVersion: Record<ID, TemplateOverride[]>;
  // Note: Immutable published versions, migrationReceipts, and importDecisions are NEVER erased by undo.
}

const COMPATIBILITY_RANK: Record<CompatibilityStatus, number> = {
  compatible: 0,
  'requires-dependencies': 1,
  'not-verified': 2,
  unsupported: 3,
};

export const RIGHTS_OPERATIONS: readonly {
  value: TemplateRightsOperation;
  label: string;
}[] = [
  { value: 'preview', label: 'Preview' },
  { value: 'personal-use', label: 'Personal Use' },
  { value: 'internal-team-use', label: 'Internal Team Use' },
  { value: 'project-use', label: 'Project Use' },
  { value: 'commercial-production', label: 'Commercial Production' },
  { value: 'source-modification', label: 'Source Modification' },
  { value: 'cross-project-reuse', label: 'Cross-Project Reuse' },
  { value: 'source-package-export', label: 'Source Package Export' },
  { value: 'team-distribution', label: 'Team Distribution' },
  { value: 'third-party-redistribution', label: 'Third-Party Redistribution' },
  { value: 'product-bundling', label: 'Product Bundling' },
];

export const STUDIO_CAPTURE_COMPOSITIONS: readonly {
  id: ID;
  label: string;
  workspaceId: ID;
  suggestedKeys: readonly string[];
}[] = [
  {
    id: 'COMP-STUDIO-801',
    label: 'Studio Comp — Field Report Lower Third (rev-3)',
    workspaceId: 'climate-doc',
    suggestedKeys: ['headline', 'locationTag', 'accentColor'],
  },
  {
    id: 'COMP-STUDIO-804',
    label: 'Studio Comp — Ice Core Metric Graph (rev-2)',
    workspaceId: 'climate-doc',
    suggestedKeys: ['metricValue', 'metricUnit', 'footnote'],
  },
  {
    id: 'COMP-STUDIO-902',
    label: 'Studio Comp — Bilingual Code Callout (rev-1)',
    workspaceId: 'tech-edu',
    suggestedKeys: ['titleText', 'codeSnippet', 'rtlMode'],
  },
  {
    id: 'COMP-STUDIO-950',
    label: 'Studio Comp — Host Guest Nameplate (rev-2)',
    workspaceId: 'podcast-brand',
    suggestedKeys: ['guestName', 'guestRole'],
  },
];

export const LIBRARY_ASSET_PICKER_OPTIONS: readonly {
  label: string;
  mediaType: string;
  ref: LibraryAssetRef;
}[] = [
  {
    label: 'Dr. Elena Ruiz Portrait (ASSET-IMG-004829 · v1)',
    mediaType: 'image',
    ref: { assetId: 'ASSET-IMG-004829', assetVersionId: 'VER-004829-1' },
  },
  {
    label: 'LowerThird Frame SVG (ASSET-GFX-004832 · v2)',
    mediaType: 'graphics',
    ref: { assetId: 'ASSET-GFX-004832', assetVersionId: 'VER-004832-2' },
  },
  {
    label: 'Glacier Aerial Clip (ASSET-VID-004828 · v2)',
    mediaType: 'video',
    ref: { assetId: 'ASSET-VID-004828', assetVersionId: 'VER-004828-2' },
  },
  {
    label: 'Archival Footage Offline (ASSET-VID-004831 · v1 · Offline)',
    mediaType: 'video',
    ref: { assetId: 'ASSET-VID-004831', assetVersionId: 'VER-004831-1' },
  },
  {
    label: 'Bilingual Badge Frame (ASSET-TEC-009102 · v1)',
    mediaType: 'graphics',
    ref: { assetId: 'ASSET-TEC-009102', assetVersionId: 'VER-009102-1' },
  },
];

function scoreRelevance(
  query: string,
  def: TemplateDefinition,
  version: TemplateVersion,
  depNames: string[],
  brandName: string,
): number {
  const q = query.trim().toLowerCase();
  if (!q) return 100;
  let score = 0;
  const name = def.name.toLowerCase();
  const desc = def.description.toLowerCase();
  const id = def.id.toLowerCase();
  if (id === q) score += 120;
  if (name === q) score += 110;
  else if (name.startsWith(q)) score += 90;
  else if (name.includes(q)) score += 70;
  if (desc.includes(q)) score += 40;
  if (def.productionPurpose.toLowerCase().includes(q)) score += 30;
  if (def.tags.some((t) => t.toLowerCase().includes(q))) score += 55;
  if (version.engine.toLowerCase().includes(q)) score += 35;
  if (version.versionLabel.toLowerCase().includes(q)) score += 25;
  if (brandName.toLowerCase().includes(q)) score += 45;
  if (depNames.some((n) => n.toLowerCase().includes(q))) score += 35;
  if (
    version.inputSchema.some(
      (f) => f.label.toLowerCase().includes(q) || f.key.toLowerCase().includes(q),
    )
  ) {
    score += 30;
  }
  return score;
}

export interface TemplatesStoreInit {
  dataset: TemplateWorkspaceDataset;
  workspaceId: ID;
  projectId?: ID;
  scoped?: boolean;
}

export class TemplatesStore {
  readonly scopedSession: boolean;
  dataset = $state<TemplateWorkspaceDataset>(createTemplateFixtures());
  workspaceId = $state<ID>('climate-doc');
  projectId = $state<ID>('proj-s01');

  // Explorer & Gallery State
  query = $state('');
  quickView = $state<ExplorerQuickView>('all');
  categoryId = $state<ID>('');
  engineFilter = $state<'' | TemplateEngine>('');
  lifecycleFilter = $state<'' | TemplateLifecycle>('');
  compatibilityFilter = $state<'' | CompatibilityStatus>('');
  aspectRatioFilter = $state<'' | AspectRatio>('');
  sourceFilter = $state<'' | TemplateSourceKind>('');
  brandPolicyFilter = $state<ID>('');
  brandLockedOnly = $state(false);
  viewMode = $state<GalleryViewMode>('grid');
  sortBy = $state<TemplateSortKey>('relevance');
  density = $state<'comfortable' | 'compact'>('comfortable');
  pageSize = $state<number>(12);
  pageIndex = $state<number>(0);

  // Selection (starts on Signal Lower Third v3.2 to show Master-Instance, sandbox, and v4.0 breaking upgrade!)
  selectedTemplateId = $state<ID>('TPL-012');
  selectedVersionId = $state<ID>('TPL-012-v3.2');
  selectedVariantId = $state<ID>('VAR-012-32-169');
  inspectorTab = $state<TemplateInspectorTab>('overview');

  // Contextual Rights Operation Selector
  rightsOperation = $state<TemplateRightsOperation>('commercial-production');

  // Local Parameter Preview Sandbox Drafts (isolated from immutable Master!)
  sandboxOverridesByVersion = $state<Record<ID, TemplateOverride[]>>({});

  // Dock, Drawers & Modals
  dockOpen = $state(true);
  explorerDrawerOpen = $state(false);
  inspectorDrawerOpen = $state(false);
  importOpen = $state(false);
  migrationOpen = $state(false);
  authoringOpen = $state(false);
  portableOpen = $state(false);
  advisorOpen = $state(false);
  handoffPreview = $state<TemplateHandoffPreview | null>(null);

  // Migration Lab State
  migrationInstanceId = $state<ID>('');
  migrationTargetVersionId = $state<ID>('');
  migrationCustomMappings = $state<InputMigrationMapping[]>([]);
  activeMigrationPlan = $state<TemplateMigrationPlan | null>(null);
  migrationRationale = $state('');

  // Advisory Review State & Authoring Proposals
  recommendationReviews = $state<Record<ID, 'pending' | 'acknowledged' | 'dismissed'>>({});
  authoringProposals = $state<AuthoringProposalRecord[]>([]);

  // Notifications & Undo/Redo
  notice = $state('');
  undoStack = $state<TemplateUndoSnapshot[]>([]);
  redoStack = $state<TemplateUndoSnapshot[]>([]);
  private serial = 500;

  readonly skillAdapters = resolveTemplateSkillAdapters();
  readonly registryStats = TEMPLATES_REGISTRY_STATS;

  constructor(init?: TemplatesStoreInit) {
    this.scopedSession = Boolean(init?.scoped);
    if (init) {
      this.dataset = init.dataset;
      this.workspaceId = init.workspaceId;
      this.projectId = init.projectId ?? init.dataset.projects[0]?.id ?? '';
      const firstDef = init.dataset.definitions[0];
      this.selectedTemplateId = firstDef?.id ?? '';
      this.selectedVersionId = firstDef?.currentPublishedVersionId ?? '';
      this.selectedVariantId = '';
    }
  }

  // --- Workspace-Scoped Derived State ---
  workspaceInfo = $derived(
    this.dataset.workspaces.find((w) => w.id === this.workspaceId) ?? this.dataset.workspaces[0],
  );

  workspaceProjects = $derived(
    this.dataset.projects.filter((p) => p.workspaceId === this.workspaceId),
  );

  activeProject = $derived(
    this.workspaceProjects.find((p) => p.id === this.projectId) ?? this.workspaceProjects[0],
  );

  workspaceBrandPolicies = $derived(
    this.dataset.brandPolicies.filter((b) => b.workspaceId === this.workspaceId),
  );

  activeProjectBrandPolicy = $derived(
    this.activeProject?.activeBrandPolicyRef
      ? this.dataset.brandPolicies.find(
          (b) =>
            b.id === this.activeProject.activeBrandPolicyRef?.entityId &&
            b.revisionId === this.activeProject.activeBrandPolicyRef?.revisionId,
        )
      : undefined,
  );

  workspaceDefinitions = $derived(
    this.dataset.definitions.filter((d) => d.workspaceId === this.workspaceId),
  );

  workspaceInstances = $derived(
    this.dataset.instances.filter((i) => i.workspaceId === this.workspaceId),
  );

  workspaceImportFixtures = $derived(
    this.dataset.importFixtures.filter((f) => f.workspaceId === this.workspaceId),
  );

  workspaceCaptureCompositions = $derived(
    STUDIO_CAPTURE_COMPOSITIONS.filter((c) => c.workspaceId === this.workspaceId),
  );

  // Catalog Entries with derived Preflight, Dependency Graph, Impact & Relevance
  catalogEntries = $derived.by((): CatalogTemplateEntry[] => {
    const entries: CatalogTemplateEntry[] = [];
    const projId = this.activeProject?.id;

    for (const def of this.workspaceDefinitions) {
      const allVersions = this.dataset.versions
        .filter((v) => v.templateId === def.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const representative =
        allVersions.find((v) => v.id === def.currentPublishedVersionId) ?? allVersions[0];
      if (!representative) continue;

      const variants = this.dataset.variants.filter((v) =>
        representative.variantIds.includes(v.id),
      );
      const aspectRatios = Array.from(new Set(variants.map((v) => v.aspectRatio)));
      const preflight = evaluateCompatibility({
        templateId: def.id,
        versionId: representative.id,
        projectId: projId ?? '',
        intendedOperation: 'instantiate',
        dataset: this.dataset,
        workspaceId: this.workspaceId,
      });
      const compatibilityStatus = derivePreflightStatus(preflight);
      const depGraph = resolveDependencyGraph(representative.id, this.dataset);
      const impact = calculateInstanceImpact(def.id, this.dataset, this.workspaceId);
      const brandPolicy = representative.brandPolicyRef
        ? this.dataset.brandPolicies.find(
            (b) =>
              b.id === representative.brandPolicyRef?.entityId &&
              b.revisionId === representative.brandPolicyRef?.revisionId,
          )
        : undefined;
      const isBrandLocked = Boolean(
        representative.brandPolicyRef &&
        (representative.inputSchema.some((f) => f.lockedByBrand) ||
          (brandPolicy && brandPolicy.lockedPropertyKeys.length > 0)),
      );
      const hasDraftUpdate = allVersions.some((v) => v.lifecycle === 'draft');
      const hasInstanceUpdates = impact.upgradeCandidateCount > 0;
      const hasMissingDeps =
        depGraph.missingRequiredCount > 0 ||
        depGraph.missingFontCount > 0 ||
        depGraph.missingPluginCount > 0 ||
        depGraph.assetIssueCount > 0 ||
        depGraph.cycle.hasCycle;
      const rightsEval = evaluateRightsContext({
        version: representative,
        operation: this.activeProject?.commercialUse ? 'commercial-production' : 'project-use',
        dataset: this.dataset,
      });
      const hasRightsReview =
        rightsEval.status === 'expired' ||
        rightsEval.status === 'restricted' ||
        rightsEval.status === 'requires-review' ||
        rightsEval.status === 'unknown';

      const relevanceScore = scoreRelevance(
        this.query,
        def,
        representative,
        depGraph.items.map((i) => i.dependency.requirement.displayName),
        brandPolicy?.name ?? '',
      );

      entries.push({
        def,
        version: representative,
        allVersions,
        variants,
        aspectRatios,
        preflight,
        compatibilityStatus,
        depGraph,
        impact,
        brandPolicy,
        isBrandLocked,
        hasDraftUpdate,
        hasInstanceUpdates,
        hasMissingDeps,
        hasRightsReview,
        relevanceScore,
      });
    }
    return entries;
  });

  // Explorer Derived Counts (strictly derived — zero fabricated totals!)
  explorerCounts = $derived.by(() => {
    const all = this.catalogEntries;
    const activeCatalog = all.filter((e) => e.version.lifecycle !== 'archived');
    const byCategory: Record<ID, number> = {};
    const byEngine: Record<TemplateEngine, number> = {
      'vas-native': 0,
      'adobe-mogrt': 0,
      'fusion-macro': 0,
      external: 0,
    };
    const bySource: Record<TemplateSourceKind, number> = {
      official: 0,
      imported: 0,
      team: 0,
      personal: 0,
    };

    for (const c of this.dataset.categories) {
      byCategory[c.id] = 0;
    }
    for (const e of all) {
      for (const cid of e.def.categoryIds) {
        byCategory[cid] = (byCategory[cid] ?? 0) + 1;
      }
      byEngine[e.version.engine] += 1;
      bySource[e.def.sourceKind] += 1;
    }

    return {
      all: activeCatalog.length,
      totalIncludingArchived: all.length,
      favorites: all.filter((e) => Boolean(e.def.favorite)).length,
      recent: all.filter((e) => e.def.updatedAt >= '2026-11-15').length,
      team: all.filter((e) => e.def.sourceKind === 'team').length,
      personal: all.filter((e) => e.def.sourceKind === 'personal').length,
      brandLocked: all.filter((e) => e.isBrandLocked).length,
      updateAvailable: all.filter((e) => e.hasInstanceUpdates || e.hasDraftUpdate).length,
      missingDependencies: all.filter((e) => e.hasMissingDeps).length,
      deprecated: all.filter((e) => e.version.lifecycle === 'deprecated').length,
      archived: all.filter((e) => e.version.lifecycle === 'archived').length,
      byCategory,
      byEngine,
      bySource,
    };
  });

  filteredEntries = $derived.by(() => {
    const q = this.query.trim();
    return this.catalogEntries.filter((e) => {
      if (
        this.quickView === 'all' &&
        e.version.lifecycle === 'archived' &&
        this.lifecycleFilter !== 'archived'
      ) {
        return false;
      }
      if (this.quickView === 'favorites' && !e.def.favorite) return false;
      if (this.quickView === 'recent' && e.def.updatedAt < '2026-11-15') return false;
      if (this.quickView === 'team' && e.def.sourceKind !== 'team') return false;
      if (this.quickView === 'personal' && e.def.sourceKind !== 'personal') return false;
      if (this.quickView === 'brand-locked' && !e.isBrandLocked) return false;
      if (this.quickView === 'update-available' && !(e.hasInstanceUpdates || e.hasDraftUpdate)) {
        return false;
      }
      if (this.quickView === 'missing-dependencies' && !e.hasMissingDeps) return false;
      if (this.quickView === 'deprecated' && e.version.lifecycle !== 'deprecated') return false;
      if (this.quickView === 'archived' && e.version.lifecycle !== 'archived') return false;

      if (this.categoryId && !e.def.categoryIds.includes(this.categoryId)) return false;
      if (this.engineFilter && e.version.engine !== this.engineFilter) return false;
      if (this.lifecycleFilter && e.version.lifecycle !== this.lifecycleFilter) return false;
      if (this.compatibilityFilter && e.compatibilityStatus !== this.compatibilityFilter) {
        return false;
      }
      if (this.aspectRatioFilter && !e.aspectRatios.includes(this.aspectRatioFilter)) return false;
      if (this.sourceFilter && e.def.sourceKind !== this.sourceFilter) return false;
      if (this.brandPolicyFilter && e.version.brandPolicyRef?.entityId !== this.brandPolicyFilter) {
        return false;
      }
      if (this.brandLockedOnly && !e.isBrandLocked) return false;
      if (q && e.relevanceScore <= 0) return false;
      return true;
    });
  });

  sortedEntries = $derived.by(() => {
    const list = [...this.filteredEntries];
    list.sort((a, b) => {
      switch (this.sortBy) {
        case 'name':
          return a.def.name.localeCompare(b.def.name);
        case 'updated':
          return b.def.updatedAt.localeCompare(a.def.updatedAt);
        case 'released':
          return b.version.createdAt.localeCompare(a.version.createdAt);
        case 'usage':
          return (
            b.impact.totalInstances - a.impact.totalInstances ||
            a.def.name.localeCompare(b.def.name)
          );
        case 'compatibility':
          return (
            COMPATIBILITY_RANK[a.compatibilityStatus] - COMPATIBILITY_RANK[b.compatibilityStatus] ||
            a.def.name.localeCompare(b.def.name)
          );
        case 'relevance':
        default:
          if (this.query.trim()) {
            return b.relevanceScore - a.relevanceScore || a.def.name.localeCompare(b.def.name);
          }
          // Default deterministic catalog order: favorites & featured editorial templates first
          return (
            b.impact.totalInstances - a.impact.totalInstances || a.def.id.localeCompare(b.def.id)
          );
      }
    });
    return list;
  });

  pageCount = $derived(Math.max(1, Math.ceil(this.sortedEntries.length / this.pageSize)));

  pagedEntries = $derived.by(() => {
    const clampedPage = Math.min(this.pageIndex, this.pageCount - 1);
    const start = clampedPage * this.pageSize;
    return this.sortedEntries.slice(start, start + this.pageSize);
  });

  // --- Active Inspected Template / Version / Variant ---
  selectedDefinition = $derived(
    this.workspaceDefinitions.find((d) => d.id === this.selectedTemplateId) ??
      this.sortedEntries[0]?.def ??
      this.workspaceDefinitions[0],
  );

  selectedVersions = $derived.by(() => {
    const def = this.selectedDefinition;
    if (!def) return [];
    return this.dataset.versions
      .filter((v) => v.templateId === def.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });

  selectedVersion = $derived.by(() => {
    const versions = this.selectedVersions;
    if (versions.length === 0) return undefined;
    return (
      versions.find((v) => v.id === this.selectedVersionId) ??
      versions.find((v) => v.id === this.selectedDefinition?.currentPublishedVersionId) ??
      versions[0]
    );
  });

  selectedVariants = $derived.by(() => {
    const ver = this.selectedVersion;
    if (!ver) return [];
    return this.dataset.variants.filter((v) => ver.variantIds.includes(v.id));
  });

  selectedVariant = $derived.by(() => {
    const ver = this.selectedVersion;
    if (!ver) return undefined;
    const exact = this.selectedVariants.find((v) => v.id === this.selectedVariantId);
    if (exact) return exact;
    const resolved = resolveTemplateVariant(
      ver,
      this.activeProject?.targetAspectRatio,
      undefined,
      this.dataset,
    );
    return resolved.variant ?? this.selectedVariants[0];
  });

  selectedSandboxOverrides = $derived(
    this.selectedVersion ? (this.sandboxOverridesByVersion[this.selectedVersion.id] ?? []) : [],
  );

  selectedBrandPolicy = $derived.by(() => {
    const ref = this.selectedVersion?.brandPolicyRef;
    if (!ref) return undefined;
    return this.dataset.brandPolicies.find(
      (b) => b.id === ref.entityId && b.revisionId === ref.revisionId,
    );
  });

  selectedLicense = $derived.by(() => {
    const ref = this.selectedVersion?.licenseRef;
    if (!ref) return undefined;
    return this.dataset.licenses.find(
      (l) => l.id === ref.entityId && l.revisionId === ref.revisionId,
    );
  });

  selectedEffectiveInputs = $derived.by(() => {
    const ver = this.selectedVersion;
    if (!ver) return { entries: [], valuesByKey: {}, findings: [], valid: true };
    return resolveEffectiveInputs({
      version: ver,
      variant: this.selectedVariant,
      overrides: this.selectedSandboxOverrides,
      brandPolicy: this.selectedBrandPolicy,
      workspaceId: this.workspaceId,
      inventory: this.dataset.inventory,
    });
  });

  selectedPreflight = $derived.by((): PreflightResult | undefined => {
    const def = this.selectedDefinition;
    const ver = this.selectedVersion;
    if (!def || !ver) return undefined;
    return evaluateCompatibility({
      templateId: def.id,
      versionId: ver.id,
      variantId: this.selectedVariants.some((v) => v.id === this.selectedVariantId)
        ? this.selectedVariantId
        : undefined,
      projectId: this.activeProject?.id ?? '',
      overrides: this.selectedSandboxOverrides,
      intendedOperation: 'instantiate',
      dataset: this.dataset,
      workspaceId: this.workspaceId,
    });
  });

  selectedCompatibilityStatus = $derived(
    this.selectedPreflight ? derivePreflightStatus(this.selectedPreflight) : 'not-verified',
  );

  selectedDepGraph = $derived(
    this.selectedVersion
      ? resolveDependencyGraph(this.selectedVersion.id, this.dataset)
      : undefined,
  );

  selectedRightsEvaluation = $derived.by(() => {
    const ver = this.selectedVersion;
    if (!ver) return undefined;
    return evaluateRightsContext({
      version: ver,
      operation: this.rightsOperation,
      dataset: this.dataset,
    });
  });

  selectedImpact = $derived(
    this.selectedDefinition
      ? calculateInstanceImpact(this.selectedDefinition.id, this.dataset, this.workspaceId)
      : undefined,
  );

  selectedVersionComparison = $derived.by(() => {
    const def = this.selectedDefinition;
    const ver = this.selectedVersion;
    if (!def || !ver) return null;
    const latestId = def.currentPublishedVersionId;
    if (latestId && latestId !== ver.id) {
      return compareTemplateVersions(ver.id, latestId, this.dataset);
    }
    if (ver.parentVersionId) {
      return compareTemplateVersions(ver.parentVersionId, ver.id, this.dataset);
    }
    return null;
  });

  selectedPortableManifest = $derived.by((): PortableTemplateManifest | null => {
    const def = this.selectedDefinition;
    const ver = this.selectedVersion;
    if (!def || !ver) return null;
    return buildPortableManifest({
      templateId: def.id,
      versionId: ver.id,
      workspaceId: this.workspaceId,
      dataset: this.dataset,
    });
  });

  advisorRecommendations = $derived.by((): TemplateAdvisorRecommendation[] => {
    const base = buildAdvisorRecommendations(
      this.selectedVersion,
      this.activeProject?.id ?? '',
      this.workspaceId,
      this.dataset,
    );
    return base.map((rec) => ({
      ...rec,
      reviewStatus: this.recommendationReviews[rec.id] ?? rec.reviewStatus,
    }));
  });

  liveMigrationValidation = $derived(
    this.activeMigrationPlan ? validateMigrationPlan(this.activeMigrationPlan, this.dataset) : null,
  );

  // Template Health Dock Metrics (strictly derived from live workspace entries — zero hardcoded numbers!)
  healthSummary = $derived.by(() => {
    const entries = this.catalogEntries.filter((e) => e.version.lifecycle !== 'archived');
    let missingFonts = 0;
    const templatesWithMissingFonts = new Set<ID>();
    let missingRequiredPlugins = 0;
    let missingOptionalPlugins = 0;
    let offlineAssets = 0;
    let draftUpdates = 0;
    let deprecatedCount = 0;
    let rightsReviewCount = 0;
    let readyCount = 0;

    for (const entry of entries) {
      if (entry.version.lifecycle === 'deprecated') deprecatedCount += 1;
      if (entry.hasDraftUpdate) draftUpdates += 1;
      if (entry.hasRightsReview) rightsReviewCount += 1;
      if (entry.preflight.canHandoff && entry.compatibilityStatus === 'compatible') {
        readyCount += 1;
      }

      for (const item of entry.depGraph.items) {
        const { requirement } = item.dependency;
        if (requirement.kind === 'font' && item.status !== 'available') {
          missingFonts += 1;
          templatesWithMissingFonts.add(entry.def.id);
        } else if (requirement.kind === 'plugin' && item.status !== 'available') {
          if (item.dependency.required) missingRequiredPlugins += 1;
          else missingOptionalPlugins += 1;
        } else if (
          requirement.kind === 'asset' &&
          (item.status === 'offline' || item.status === 'missing')
        ) {
          offlineAssets += 1;
        }
      }
    }

    const totalInstances = this.workspaceInstances.length;
    const templatesWithInstances = new Set(this.workspaceInstances.map((i) => i.templateId)).size;
    let instancesBehind = 0;
    for (const entry of this.catalogEntries) {
      instancesBehind += entry.impact.upgradeCandidateCount;
    }

    const totalEvaluated = entries.length;
    const readyPercent = totalEvaluated > 0 ? Math.round((readyCount / totalEvaluated) * 100) : 0;

    return {
      missingFonts,
      missingFontTemplates: templatesWithMissingFonts.size,
      missingRequiredPlugins,
      missingOptionalPlugins,
      offlineAssets,
      updateCandidates: instancesBehind + draftUpdates,
      instancesBehind,
      draftUpdates,
      totalInstances,
      templatesWithInstances,
      deprecatedCount,
      rightsReviewCount,
      readyCount,
      totalEvaluated,
      readyPercent,
    };
  });

  // --- Internal Undo Snapshot Helper ---
  private pushUndo(label: string) {
    this.undoStack = [
      ...this.undoStack.slice(-19),
      {
        label,
        definitions: structuredClone($state.snapshot(this.dataset.definitions)),
        instances: structuredClone($state.snapshot(this.dataset.instances)),
        sandboxOverridesByVersion: structuredClone($state.snapshot(this.sandboxOverridesByVersion)),
      },
    ];
    this.redoStack = [];
  }

  private nextId(prefix: string): ID {
    this.serial += 1;
    return `${prefix}-${this.serial}`;
  }

  // --- Workspace & Filter Actions ---
  setWorkspace(workspaceId: ID) {
    if (!this.dataset.workspaces.some((w) => w.id === workspaceId)) return;
    this.workspaceId = workspaceId;
    const firstProj = this.dataset.projects.find((p) => p.workspaceId === workspaceId);
    this.projectId = firstProj?.id ?? '';
    this.clearFilters();
    const firstDef =
      this.dataset.definitions.find(
        (d) => d.workspaceId === workspaceId && d.currentPublishedVersionId,
      ) ?? this.dataset.definitions.find((d) => d.workspaceId === workspaceId);
    if (firstDef) {
      this.selectTemplate(firstDef.id);
    }
    this.activeMigrationPlan = null;
    this.handoffPreview = null;
    this.notice = `Switched workspace to ${this.workspaceInfo.name}.`;
  }

  setProject(projectId: ID) {
    const proj = this.workspaceProjects.find((p) => p.id === projectId);
    if (!proj) return;
    this.projectId = proj.id;
    // Sync variant to project aspect ratio ONLY if explicitly declared (never auto-crop!).
    if (this.selectedVersion) {
      const matching = this.selectedVariants.find((v) => v.aspectRatio === proj.targetAspectRatio);
      this.selectedVariantId = matching ? matching.id : '';
    }
    this.notice = `Target project context set to ${proj.name} (${proj.targetAspectRatio}).`;
  }

  clearFilters() {
    this.query = '';
    this.quickView = 'all';
    this.categoryId = '';
    this.engineFilter = '';
    this.lifecycleFilter = '';
    this.compatibilityFilter = '';
    this.aspectRatioFilter = '';
    this.sourceFilter = '';
    this.brandPolicyFilter = '';
    this.brandLockedOnly = false;
    this.pageIndex = 0;
  }

  setQuickView(view: ExplorerQuickView) {
    this.quickView = view;
    this.pageIndex = 0;
  }

  jumpToHealthFilter(view: ExplorerQuickView) {
    this.clearFilters();
    this.quickView = view;
    this.pageIndex = 0;
    const first = this.sortedEntries[0];
    if (first) {
      this.selectTemplate(first.def.id, first.version.id);
    }
  }

  selectTemplate(templateId: ID, versionId?: ID) {
    const def = this.workspaceDefinitions.find((d) => d.id === templateId);
    if (!def) return;
    this.selectedTemplateId = def.id;
    const versions = this.dataset.versions
      .filter((v) => v.templateId === def.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const chosen =
      (versionId ? versions.find((v) => v.id === versionId) : undefined) ??
      versions.find((v) => v.id === def.currentPublishedVersionId) ??
      versions[0];
    if (chosen) {
      this.selectedVersionId = chosen.id;
      const variants = this.dataset.variants.filter((v) => chosen.variantIds.includes(v.id));
      const matched = variants.find((v) => v.aspectRatio === this.activeProject?.targetAspectRatio);
      this.selectedVariantId = matched?.id ?? '';
    }
  }

  selectVersion(versionId: ID) {
    const ver = this.selectedVersions.find((v) => v.id === versionId);
    if (!ver) return;
    this.selectedVersionId = ver.id;
    const variants = this.dataset.variants.filter((v) => ver.variantIds.includes(v.id));
    const matched = variants.find((v) => v.aspectRatio === this.activeProject?.targetAspectRatio);
    this.selectedVariantId = matched?.id ?? '';
    this.notice = `Inspecting ${this.selectedDefinition?.name} ${ver.versionLabel} (${ver.lifecycle}).`;
  }

  selectVariant(variantId: ID) {
    if (!this.selectedVariants.some((v) => v.id === variantId)) return;
    this.selectedVariantId = variantId;
  }

  toggleFavorite(templateId: ID) {
    const def = this.dataset.definitions.find(
      (d) => d.id === templateId && d.workspaceId === this.workspaceId,
    );
    if (!def) return;
    this.pushUndo(`Toggle favorite ${def.name}`);
    def.favorite = !def.favorite;
    this.notice = def.favorite
      ? `Added "${def.name}" to Favorites.`
      : `Removed "${def.name}" from Favorites.`;
  }

  // --- Parameter Preview Sandbox (Master remains immutable!) ---
  setSandboxOverride(override: TemplateOverride): { accepted: boolean; error?: string } {
    const ver = this.selectedVersion;
    if (!ver) return { accepted: false, error: 'No active template version selected.' };
    if (ver.engine !== 'vas-native') {
      const msg = `Cannot configure ${ver.engine} parameters natively in VAS frontend.`;
      this.notice = msg;
      return { accepted: false, error: msg };
    }

    const field = ver.inputSchema.find((f) => f.key === override.key);
    if (!field) return { accepted: false, error: `Unknown input key "${override.key}".` };

    const findings = validateInputOverride({
      override,
      schema: ver.inputSchema,
      workspaceId: this.workspaceId,
      brandPolicy: this.selectedBrandPolicy,
      inventory: this.dataset.inventory,
    });
    const blocking = findings.find((f) => f.severity === 'blocking');
    if (blocking) {
      this.notice = blocking.message;
      return { accepted: false, error: blocking.message };
    }

    const current = this.sandboxOverridesByVersion[ver.id] ?? [];
    const next = [...current.filter((o) => o.key !== override.key), override];
    this.sandboxOverridesByVersion = {
      ...this.sandboxOverridesByVersion,
      [ver.id]: next,
    };
    return { accepted: true };
  }

  resetSandboxInput(key: string) {
    const ver = this.selectedVersion;
    if (!ver) return;
    const current = this.sandboxOverridesByVersion[ver.id] ?? [];
    this.sandboxOverridesByVersion = {
      ...this.sandboxOverridesByVersion,
      [ver.id]: current.filter((o) => o.key !== key),
    };
    this.notice = `Reset sandbox parameter "${key}" to Master default.`;
  }

  resetAllSandboxOverrides() {
    const ver = this.selectedVersion;
    if (!ver) return;
    this.sandboxOverridesByVersion = {
      ...this.sandboxOverridesByVersion,
      [ver.id]: [],
    };
    this.notice = `Cleared all sandbox overrides for ${ver.versionLabel}; Master defaults unchanged.`;
  }

  // --- Scenario A: Master–Instance Isolation (Create & Edit Instance) ---
  createSimulatedInstance(locationLabel?: string): {
    created: boolean;
    instance?: TemplateInstance;
    error?: string;
  } {
    const def = this.selectedDefinition;
    const ver = this.selectedVersion;
    const proj = this.activeProject;
    if (!def || !ver || !proj) {
      return { created: false, error: 'Select a template, version, and project first.' };
    }

    const preflight = evaluateCompatibility({
      templateId: def.id,
      versionId: ver.id,
      variantId: this.selectedVariants.some((v) => v.id === this.selectedVariantId)
        ? this.selectedVariantId
        : undefined,
      projectId: proj.id,
      overrides: this.selectedSandboxOverrides,
      intendedOperation: 'instantiate',
      dataset: this.dataset,
      workspaceId: this.workspaceId,
    });

    if (preflight.blockingCount > 0) {
      const firstReason =
        preflight.findings.find((f) => f.severity === 'blocking')?.message ??
        'Instantiation blocked by compatibility preflight.';
      this.notice = `Instantiation blocked: ${firstReason}`;
      return { created: false, error: firstReason };
    }

    const chosenVariant =
      this.selectedVariant ??
      this.selectedVariants.find((v) => v.aspectRatio === proj.targetAspectRatio) ??
      this.selectedVariants[0];

    this.pushUndo(`Create simulated instance of ${def.name}`);
    const instance: TemplateInstance = {
      id: this.nextId('INS'),
      workspaceId: this.workspaceId,
      projectId: proj.id,
      locationLabel:
        locationLabel?.trim() || `${proj.name} · Studio Preview Slot (${ver.versionLabel})`,
      templateId: def.id,
      pinnedVersionId: ver.id,
      variantId: chosenVariant?.id,
      overrides: structuredClone($state.snapshot(this.selectedSandboxOverrides)),
      revision: 1,
      createdAt: this.dataset.clockIso,
      updatedAt: this.dataset.clockIso,
    };

    this.dataset.instances = [...this.dataset.instances, instance];
    this.notice = `Created simulated instance ${instance.id} pinned to ${def.name} ${ver.versionLabel} (Master remains read-only).`;
    return { created: true, instance };
  }

  editInstanceOverride(instanceId: ID, override: TemplateOverride): boolean {
    const inst = this.dataset.instances.find(
      (i) => i.id === instanceId && i.workspaceId === this.workspaceId,
    );
    if (!inst) return false;
    const ver = this.dataset.versions.find((v) => v.id === inst.pinnedVersionId);
    if (!ver) return false;
    const field = ver.inputSchema.find((f) => f.key === override.key);
    if (!field) return false;
    const brandPolicy = ver.brandPolicyRef
      ? this.dataset.brandPolicies.find(
          (b) =>
            b.id === ver.brandPolicyRef?.entityId &&
            b.revisionId === ver.brandPolicyRef?.revisionId,
        )
      : undefined;
    const findings = validateInputOverride({
      override,
      schema: ver.inputSchema,
      workspaceId: this.workspaceId,
      brandPolicy,
      inventory: this.dataset.inventory,
    });
    if (findings.some((f) => f.severity === 'blocking')) {
      this.notice = findings[0].message;
      return false;
    }

    this.pushUndo(`Edit instance ${instanceId}`);
    inst.overrides = [...inst.overrides.filter((o) => o.key !== override.key), override];
    inst.revision += 1;
    inst.updatedAt = this.dataset.clockIso;
    this.notice = `Updated ${inst.id} override "${override.key}" (rev ${inst.revision}); Master untouched.`;
    return true;
  }

  // --- Scenario B: Publish New Version Without Mutating Pinned Instances ---
  publishDraftVersion(versionId: ID): boolean {
    const ver = this.dataset.versions.find((v) => v.id === versionId);
    if (!ver || ver.lifecycle !== 'draft') {
      this.notice = 'Only draft TemplateVersions can be published.';
      return false;
    }
    const def = this.dataset.definitions.find(
      (d) => d.id === ver.templateId && d.workspaceId === this.workspaceId,
    );
    if (!def) return false;

    ver.lifecycle = 'published';
    def.currentPublishedVersionId = ver.id;
    def.updatedAt = this.dataset.clockIso;
    this.selectedVersionId = ver.id;

    const pinnedCount = this.dataset.instances.filter(
      (i) => i.templateId === def.id && i.pinnedVersionId !== ver.id,
    ).length;

    this.notice = `Published ${def.name} ${ver.versionLabel}. ${pinnedCount} existing pinned instance(s) remain untouched and show as explicit upgrade candidates.`;
    return true;
  }

  // --- Scenario C & I: Explicit Instance Migration Lab & Stale Detection ---
  openMigrationLab(instanceId?: ID, targetVersionId?: ID) {
    const impact = this.selectedImpact;
    const targetInst =
      (instanceId
        ? this.workspaceInstances.find((i) => i.id === instanceId)
        : (impact?.instanceRows.find((r) => r.upgradeAvailable)?.instance ??
          impact?.instanceRows[0]?.instance)) ?? this.workspaceInstances[0];

    if (!targetInst) {
      this.notice = 'No template instances exist in this workspace to migrate.';
      return;
    }

    const def = this.dataset.definitions.find((d) => d.id === targetInst.templateId);
    const chosenTargetVerId =
      targetVersionId ??
      def?.currentPublishedVersionId ??
      this.dataset.versions.find(
        (v) => v.templateId === targetInst.templateId && v.id !== targetInst.pinnedVersionId,
      )?.id ??
      targetInst.pinnedVersionId;

    this.migrationInstanceId = targetInst.id;
    this.migrationTargetVersionId = chosenTargetVerId;
    this.migrationCustomMappings = [];
    this.migrationRationale = '';
    this.activeMigrationPlan = buildMigrationPlan({
      id: this.nextId('MIG'),
      instance: targetInst,
      targetVersionId: chosenTargetVerId,
      customMappings: [],
      dataset: this.dataset,
    });
    this.migrationOpen = true;
  }

  selectMigrationTarget(instanceId: ID, targetVersionId: ID) {
    const inst = this.workspaceInstances.find((i) => i.id === instanceId);
    if (!inst) return;
    this.migrationInstanceId = inst.id;
    this.migrationTargetVersionId = targetVersionId;
    this.migrationCustomMappings = [];
    this.activeMigrationPlan = buildMigrationPlan({
      id: this.nextId('MIG'),
      instance: inst,
      targetVersionId,
      customMappings: [],
      dataset: this.dataset,
    });
  }

  setMigrationMapping(mapping: InputMigrationMapping) {
    const inst = this.workspaceInstances.find((i) => i.id === this.migrationInstanceId);
    if (!inst || !this.migrationTargetVersionId) return;
    const next = [
      ...this.migrationCustomMappings.filter(
        (m) =>
          (mapping.sourceKey ? m.sourceKey !== mapping.sourceKey : true) &&
          (mapping.targetKey ? m.targetKey !== mapping.targetKey : true),
      ),
      mapping,
    ];
    this.migrationCustomMappings = next;
    this.activeMigrationPlan = buildMigrationPlan({
      id: this.nextId('MIG'),
      instance: inst,
      targetVersionId: this.migrationTargetVersionId,
      customMappings: next,
      dataset: this.dataset,
    });
  }

  repreviewMigrationPlan() {
    const inst = this.workspaceInstances.find((i) => i.id === this.migrationInstanceId);
    if (!inst || !this.migrationTargetVersionId) return;
    this.activeMigrationPlan = buildMigrationPlan({
      id: this.nextId('MIG'),
      instance: inst,
      targetVersionId: this.migrationTargetVersionId,
      customMappings: this.migrationCustomMappings,
      dataset: this.dataset,
    });
    this.notice = `Re-previewed migration plan against latest live revision (rev ${inst.revision}).`;
  }

  simulateConcurrentInstanceEditForStaleTest() {
    const inst = this.workspaceInstances.find((i) => i.id === this.migrationInstanceId);
    if (!inst) return;
    inst.revision += 1;
    inst.updatedAt = this.dataset.clockIso;
    this.notice = `Simulated concurrent edit on ${inst.id} (rev ${inst.revision}) — active migration plan is now stale and must be re-previewed.`;
  }

  confirmLocalMigration(): { applied: boolean; receipt?: MigrationReceipt; errors: string[] } {
    if (!this.activeMigrationPlan) {
      return { applied: false, errors: ['No active migration plan previewed.'] };
    }
    const result = applyLocalMigration({
      plan: this.activeMigrationPlan,
      rationale: this.migrationRationale,
      receiptId: this.nextId('RCPT'),
      dataset: this.dataset,
    });

    if (!result.applied || !result.updatedInstance || !result.receipt) {
      this.notice = `Migration blocked: ${result.errors[0] ?? 'Validation failed.'}`;
      return { applied: false, errors: result.errors };
    }

    this.pushUndo(`Migrate ${result.updatedInstance.id}`);
    this.dataset.instances = this.dataset.instances.map((i) =>
      i.id === result.updatedInstance!.id ? result.updatedInstance! : i,
    );
    this.dataset.migrationReceipts = [result.receipt, ...this.dataset.migrationReceipts];
    this.activeMigrationPlan = null;
    this.migrationOpen = false;
    this.notice = `Migrated ${result.updatedInstance.id} to ${result.receipt.targetVersionId} (Receipt ${result.receipt.id}, local simulation).`;
    return { applied: true, receipt: result.receipt, errors: [] };
  }

  // --- Scenario F: Review Approved Dependency Alternative (No OS Install) ---
  applyApprovedDependencyAlternative(dependencyId: ID): boolean {
    const dep = this.dataset.dependencies.find((d) => d.id === dependencyId);
    if (!dep || !dep.approvedAlternativeId) {
      this.notice = 'No approved alternative is defined for this dependency.';
      return false;
    }

    const { requirement } = dep;
    if (requirement.kind === 'font') {
      const altId = dep.approvedAlternativeId;
      const altFont = this.dataset.inventory.availableFonts[altId];
      if (!altFont) return false;
      const altLabel = dep.approvedAlternativeLabel ?? altId;
      dep.requirement = {
        kind: 'font',
        fontRef: altId,
        displayName: altLabel,
        expectedVersion: altFont.version,
      };
      this.dataset.inventory.revision = `${this.dataset.inventory.revision}-sub`;
      this.notice = `Applied approved font substitute "${altLabel}" in local catalog session (no OS font installed).`;
      return true;
    }
    return false;
  }

  // --- Data-Only Package Import ---
  previewImportManifest(rawJson: string, packageFilename: string) {
    return validateImportManifest(rawJson, packageFilename, this.workspaceId, this.dataset);
  }

  registerImportedPackage(
    rawJson: string,
    packageFilename: string,
  ): {
    registered: boolean;
    templateId?: ID;
    errors: string[];
  } {
    const validation = validateImportManifest(
      rawJson,
      packageFilename,
      this.workspaceId,
      this.dataset,
    );
    if (!validation.valid || !validation.parsed) {
      this.dataset.importDecisions = [
        {
          id: this.nextId('IMP-DEC'),
          workspaceId: this.workspaceId,
          packageFilename,
          outcome: 'rejected',
          timestamp: this.dataset.clockIso,
          note: validation.errors.join(' '),
        },
        ...this.dataset.importDecisions,
      ];
      this.notice = `Import rejected: ${validation.errors[0]}`;
      return { registered: false, errors: validation.errors };
    }

    const parsed = validation.parsed;
    const isDuplicateId = validation.duplicateKind === 'new-version-candidate';
    const newTemplateId = isDuplicateId ? `${parsed.id}-IMP-${++this.serial}` : parsed.id;
    const newVersionId = `${newTemplateId}-${parsed.versionLabel}`;
    const newVariantId = `VAR-${newTemplateId}-169`;
    const newDepId = `DEP-${newTemplateId}-RT`;

    this.pushUndo(`Register imported package ${parsed.name}`);

    const newDef: TemplateDefinition = {
      id: newTemplateId,
      workspaceId: this.workspaceId,
      ownerModule: parsed.artifactKind === 'brand-package' ? 'brand-owner' : 'studio-03l',
      name: isDuplicateId ? `${parsed.name} (Imported Copy)` : parsed.name,
      description: parsed.description,
      productionPurpose: 'Registered via data-only template package import wizard (local session).',
      artifactKind: parsed.artifactKind,
      sourceKind: 'imported',
      author: 'Imported Package Metadata',
      categoryIds: parsed.categoryIds.length > 0 ? parsed.categoryIds : ['cat-motion'],
      tags: [...parsed.tags, 'Imported'],
      currentPublishedVersionId: newVersionId,
      createdAt: this.dataset.clockIso,
      updatedAt: this.dataset.clockIso,
    };

    const newVersion: TemplateVersion = {
      id: newVersionId,
      templateId: newTemplateId,
      versionLabel: parsed.versionLabel,
      schemaVersion: parsed.schemaVersion,
      lifecycle: 'published',
      engine: parsed.engine,
      inputSchema: parsed.inputSchema,
      dependencyIds: [newDepId],
      variantIds: [newVariantId],
      previewPresentation: parsed.engine === 'vas-native' ? 'local-parameter-preview' : 'poster',
      durationLabel: '00:08',
      changeSummary: `Registered locally from "${packageFilename}" (data-only; not executed or installed).`,
      createdAt: this.dataset.clockIso,
    };

    const newVariant: TemplateVariant = {
      id: newVariantId,
      templateVersionId: newVersionId,
      aspectRatio: '16:9',
      width: 1920,
      height: 1080,
      layoutRef: { entityId: `LAY-${newTemplateId}`, revisionId: 'r1' },
      supportedLocales: ['en-US'],
      changeSummary: 'Declared 16:9 imported layout metadata.',
    };

    this.dataset.definitions = [newDef, ...this.dataset.definitions];
    this.dataset.versions = [newVersion, ...this.dataset.versions];
    this.dataset.variants = [newVariant, ...this.dataset.variants];
    this.dataset.dependencies = [
      ...this.dataset.dependencies,
      {
        id: newDepId,
        templateVersionId: newVersionId,
        required: true,
        requirement: {
          kind: 'runtime',
          engine: parsed.engine,
          displayName:
            parsed.engine === 'vas-native'
              ? 'VAS Native Runtime'
              : `External Runtime (${parsed.engine})`,
        },
        redistributionRights: 'unknown',
      },
    ];
    this.dataset.importDecisions = [
      {
        id: this.nextId('IMP-DEC'),
        workspaceId: this.workspaceId,
        packageFilename,
        registeredTemplateId: newTemplateId,
        outcome: 'registered-simulated',
        timestamp: this.dataset.clockIso,
        note: isDuplicateId
          ? `Registered as separate logical ID "${newTemplateId}" (no auto-merge with "${parsed.id}").`
          : `Registered data-only catalog entry "${newTemplateId}".`,
      },
      ...this.dataset.importDecisions,
    ];

    this.importOpen = false;
    this.selectTemplate(newTemplateId, newVersionId);
    this.notice = `Registered data-only catalog entry "${newDef.name}" (${newTemplateId}); not physically installed or executed.`;
    return { registered: true, templateId: newTemplateId, errors: [] };
  }

  // --- Studio Handoff & Capture as Reusable Template ---
  openStudioHandoff(
    intendedOperation: TemplateHandoffPreview['intendedOperation'] = 'instantiate',
    templateIdOverride?: ID,
    versionIdOverride?: ID,
  ) {
    const defId = templateIdOverride ?? this.selectedDefinition?.id;
    const verId = versionIdOverride ?? this.selectedVersion?.id;
    const projId = this.activeProject?.id;
    if (!defId || !verId || !projId) return;

    const preview = buildStudioHandoffPreview({
      id: this.nextId('HND'),
      templateId: defId,
      versionId: verId,
      variantId: this.selectedVariants.some((v) => v.id === this.selectedVariantId)
        ? this.selectedVariantId
        : undefined,
      projectId: projId,
      workspaceId: this.workspaceId,
      overrides: this.selectedSandboxOverrides,
      intendedOperation,
      dataset: this.dataset,
    });

    if (!preview) return;
    this.handoffPreview = preview;
    this.dataset.handoffHistory = [preview, ...this.dataset.handoffHistory.slice(0, 14)];
  }

  markHandoffReviewed(handoffId: ID) {
    if (
      this.handoffPreview &&
      this.handoffPreview.id === handoffId &&
      this.handoffPreview.status === 'draft'
    ) {
      this.handoffPreview = { ...this.handoffPreview, status: 'reviewed' };
    }
    this.dataset.handoffHistory = this.dataset.handoffHistory.map((h) =>
      h.id === handoffId && h.status === 'draft' ? { ...h, status: 'reviewed' } : h,
    );
    this.notice = `Marked Studio Handoff Preview ${handoffId} as locally reviewed (no real Studio timeline modified).`;
  }

  submitAuthoringProposal(params: {
    sourceCompositionId: ID;
    proposedName: string;
    categoryId: ID;
    exposedKeys: string[];
    aspectRatios: AspectRatio[];
  }): AuthoringProposalRecord | null {
    const name = params.proposedName.trim();
    if (!name || !this.activeProject) return null;
    const record: AuthoringProposalRecord = {
      id: this.nextId('AUTH'),
      workspaceId: this.workspaceId,
      projectId: this.activeProject.id,
      sourceCompositionId: params.sourceCompositionId,
      proposedName: name,
      categoryId: params.categoryId,
      exposedKeys: params.exposedKeys,
      aspectRatios: params.aspectRatios.length > 0 ? params.aspectRatios : ['16:9'],
      createdAt: this.dataset.clockIso,
      status: 'proposed-for-studio-03l',
    };
    this.authoringProposals = [record, ...this.authoringProposals];
    this.authoringOpen = false;
    this.notice = `Prepared Studio 03L authoring proposal "${record.proposedName}" (${record.id}) — composition editing remains in Studio.`;
    return record;
  }

  setRecommendationReview(id: ID, status: 'acknowledged' | 'dismissed') {
    this.recommendationReviews = {
      ...this.recommendationReviews,
      [id]: status,
    };
  }

  // --- Undo / Redo / Reset Demo ---
  undo() {
    const prev = this.undoStack.at(-1);
    if (!prev) return;
    this.redoStack = [
      ...this.redoStack,
      {
        label: prev.label,
        definitions: structuredClone($state.snapshot(this.dataset.definitions)),
        instances: structuredClone($state.snapshot(this.dataset.instances)),
        sandboxOverridesByVersion: structuredClone($state.snapshot(this.sandboxOverridesByVersion)),
      },
    ];
    this.undoStack = this.undoStack.slice(0, -1);
    this.dataset.definitions = prev.definitions;
    this.dataset.instances = prev.instances;
    this.sandboxOverridesByVersion = prev.sandboxOverridesByVersion;
    this.notice = `Undid "${prev.label}" (immutable published versions & receipts preserved).`;
  }

  redo() {
    const next = this.redoStack.at(-1);
    if (!next) return;
    this.undoStack = [
      ...this.undoStack,
      {
        label: next.label,
        definitions: structuredClone($state.snapshot(this.dataset.definitions)),
        instances: structuredClone($state.snapshot(this.dataset.instances)),
        sandboxOverridesByVersion: structuredClone($state.snapshot(this.sandboxOverridesByVersion)),
      },
    ];
    this.redoStack = this.redoStack.slice(0, -1);
    this.dataset.definitions = next.definitions;
    this.dataset.instances = next.instances;
    this.sandboxOverridesByVersion = next.sandboxOverridesByVersion;
    this.notice = `Redid "${next.label}".`;
  }

  syncSessionProjects(
    projects: ReadonlyArray<{ projectId: string; title: string }>,
    preferredProjectId?: ID,
  ) {
    if (!this.scopedSession) return;
    const existing = this.dataset.projects;
    const same =
      existing.length === projects.length &&
      existing.every(
        (p, idx) => p.id === projects[idx]?.projectId && p.name === projects[idx]?.title,
      );
    if (!same) {
      this.dataset.projects = projects.map((p, idx) => ({
        id: p.projectId,
        workspaceId: this.workspaceId,
        name: p.title,
        code: `PRJ-${String(idx + 1).padStart(2, '0')}`,
        targetAspectRatio: '16:9',
        commercialUse: true,
      }));
    }
    if (preferredProjectId && this.dataset.projects.some((p) => p.id === preferredProjectId)) {
      if (this.projectId !== preferredProjectId) this.projectId = preferredProjectId;
    } else if (!this.dataset.projects.some((p) => p.id === this.projectId)) {
      this.projectId = this.dataset.projects[0]?.id ?? '';
    }
  }

  syncFromLibrary(library: LibraryStore) {
    if (!this.scopedSession || library.workspaceId !== this.workspaceId) return;
    const nextCatalog: FixtureAssetCatalogEntry[] = [];
    for (const item of library.enrichedWorkspaceAssets) {
      const versions = library.dataset.versions.filter((v) => v.assetId === item.asset.id);
      const rightsStatus: FixtureAssetCatalogEntry['rightsStatus'] =
        item.rights.status === 'CLEARED_FOR_USE'
          ? 'allowed'
          : item.rights.status === 'EXPIRED'
            ? 'expired'
            : item.rights.status === 'RESTRICTED'
              ? 'restricted'
              : 'unknown';
      const availability: FixtureAssetCatalogEntry['availability'] =
        item.availability === 'online'
          ? 'online'
          : item.availability === 'offline'
            ? 'offline'
            : 'missing';
      for (const ver of versions) {
        nextCatalog.push({
          assetId: item.asset.id,
          assetVersionId: ver.id,
          workspaceId: this.workspaceId,
          displayName: `${item.asset.displayName} (${ver.versionLabel})`,
          mediaType: item.asset.mediaType,
          availability,
          rightsStatus,
          thumbnailPath: item.asset.thumbnailPath,
        });
      }
    }

    const prev = this.dataset.inventory.libraryAssets;
    const same =
      prev.length === nextCatalog.length &&
      prev.every(
        (entry, idx) =>
          entry.assetId === nextCatalog[idx]?.assetId &&
          entry.assetVersionId === nextCatalog[idx]?.assetVersionId &&
          entry.availability === nextCatalog[idx]?.availability &&
          entry.rightsStatus === nextCatalog[idx]?.rightsStatus &&
          entry.displayName === nextCatalog[idx]?.displayName,
      );
    if (same) return;

    this.dataset.inventory = {
      ...this.dataset.inventory,
      revision: `inv-${this.workspaceId}-r${++this.serial}`,
      libraryAssets: nextCatalog,
    };
  }

  createSessionTemplate(input: {
    name: string;
    description?: string;
    categoryId?: ID;
    pinnedAssetRef?: LibraryAssetRef;
    pinnedAssetLabel?: string;
    pinnedAssetMediaType?: string;
  }): { templateId: ID; versionId: ID; variantId: ID } | null {
    const trimmed = input.name.trim();
    if (!trimmed) return null;
    const seq = ++this.serial;
    const tplId = `TPL-S${seq}`;
    const verId = `${tplId}-v1.0`;
    const varId = `VAR-S${seq}-169`;
    const licId = `TLIC-S${seq}`;
    const nowIso = this.dataset.clockIso;

    const depRuntime: TemplateDependency = {
      id: `DEP-S${seq}-RT`,
      templateVersionId: verId,
      required: true,
      requirement: { kind: 'runtime', engine: 'vas-native', displayName: 'VAS Native Runtime' },
      redistributionRights: 'reference-only',
    };
    const depFont: TemplateDependency = {
      id: `DEP-S${seq}-FONT`,
      templateVersionId: verId,
      required: true,
      requirement: {
        kind: 'font',
        fontRef: 'FONT-INTER-REG',
        displayName: 'Inter Regular',
        expectedVersion: '4.0',
      },
      redistributionRights: 'eligible',
    };
    const deps: TemplateDependency[] = [depRuntime, depFont];
    if (input.pinnedAssetRef) {
      deps.push({
        id: `DEP-S${seq}-ASSET`,
        templateVersionId: verId,
        required: true,
        requirement: {
          kind: 'asset',
          assetRef: input.pinnedAssetRef,
          displayName: input.pinnedAssetLabel ?? input.pinnedAssetRef.assetId,
          mediaType: input.pinnedAssetMediaType ?? 'video',
        },
        redistributionRights: 'reference-only',
      });
    }

    const def: TemplateDefinition = {
      id: tplId,
      workspaceId: this.workspaceId,
      ownerModule: 'studio-03l',
      name: trimmed,
      description:
        input.description?.trim() ||
        `Workspace-scoped VAS Native template created in ${this.workspaceInfo.name}.`,
      productionPurpose: 'Editorial Graphics & Studio Handoff',
      artifactKind: 'motion-graphics',
      sourceKind: 'team',
      author: this.workspaceInfo.name,
      categoryIds: [input.categoryId ?? 'cat-editorial'],
      tags: ['session', 'vas-native'],
      currentPublishedVersionId: verId,
      favorite: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const variant: TemplateVariant = {
      id: varId,
      templateVersionId: verId,
      aspectRatio: '16:9',
      width: 1920,
      height: 1080,
      layoutRef: { entityId: `LAY-S${seq}`, revisionId: 'rev-1' },
      supportedLocales: ['en-US', 'ar'],
      changeSummary: 'Initial 16:9 workspace variant.',
    };

    const version: TemplateVersion = {
      id: verId,
      templateId: tplId,
      versionLabel: 'v1.0',
      schemaVersion: '1.0',
      lifecycle: 'published',
      engine: 'vas-native',
      inputSchema: [
        {
          key: 'headline',
          label: 'Headline Text',
          type: 'text',
          required: true,
          editable: true,
          defaultValue: trimmed,
        },
        ...(input.pinnedAssetRef
          ? [
              {
                key: 'sourceMedia',
                label: 'Linked Library Asset',
                type: 'asset-ref' as const,
                required: true,
                editable: true,
                defaultValue: input.pinnedAssetRef,
                allowedMediaTypes: ['video', 'image', 'graphics'],
              },
            ]
          : []),
      ],
      dependencyIds: deps.map((d) => d.id),
      variantIds: [varId],
      licenseRef: { entityId: licId, revisionId: 'r1' },
      previewPresentation: 'local-parameter-preview',
      previewThumbnailPath: '/images/reference-0.png',
      durationLabel: '00:08',
      changeSummary: 'Initial published workspace template.',
      createdAt: nowIso,
    };

    const license: TemplateLicenseRecord = {
      id: licId,
      revisionId: 'r1',
      templateId: tplId,
      licenseType: 'Workspace Production License (Session)',
      allowedOperations: [
        'preview',
        'personal-use',
        'internal-team-use',
        'project-use',
        'commercial-production',
        'source-modification',
        'cross-project-reuse',
        'team-distribution',
      ],
      restrictedOperations: ['third-party-redistribution', 'product-bundling'],
      validFrom: '2026-01-01',
      expiresAt: '2030-12-31',
      proofRef: `PROOF-${tplId}`,
      notes:
        'Cleared for workspace production; third-party redistribution requires separate review.',
    };

    this.dataset.definitions = [def, ...this.dataset.definitions];
    this.dataset.versions = [version, ...this.dataset.versions];
    this.dataset.variants = [variant, ...this.dataset.variants];
    this.dataset.dependencies = [...deps, ...this.dataset.dependencies];
    this.dataset.licenses = [license, ...this.dataset.licenses];
    this.selectTemplate(tplId, verId);
    this.notice = `Created workspace template "${trimmed}" (${tplId}@v1.0).`;
    return { templateId: tplId, versionId: verId, variantId: varId };
  }

  resetDemo() {
    this.dataset = createTemplateFixtures();
    this.workspaceId = 'climate-doc';
    this.projectId = 'proj-s01';
    this.clearFilters();
    this.selectedTemplateId = 'TPL-012';
    this.selectedVersionId = 'TPL-012-v3.2';
    this.selectedVariantId = 'VAR-012-32-169';
    this.inspectorTab = 'overview';
    this.rightsOperation = 'commercial-production';
    this.sandboxOverridesByVersion = {};
    this.activeMigrationPlan = null;
    this.handoffPreview = null;
    this.recommendationReviews = {};
    this.authoringProposals = [];
    this.undoStack = [];
    this.redoStack = [];
    this.notice = 'Reset Templates V7 workspace to canonical seed fixtures.';
  }
}
