import type {
  AssetCollection,
  AssetOperationKind,
  AssetRecord,
  AssetUsageContext,
  BrowserViewMode,
  CrossModuleHandoffPreview,
  DependencyImpactReport,
  DownstreamModule,
  DuplicateDisposition,
  ExplorerStatusView,
  FileInstance,
  ID,
  IngestMode,
  IngestPlan,
  InspectorTab,
  LibraryCategoryFilter,
  LibrarySortKey,
  LibraryWorkspaceDataset,
  ProjectPortabilityManifest,
  RightsEvaluation,
  StorageTransferPlan,
} from './models.ts';
import { createLibraryFixtures } from './fixtures.ts';
import {
  getOriginalFilesForVersion,
  resolveRenditions,
  validateArchiveProposal,
} from './validators.ts';
import {
  deriveAssetAvailability,
  deriveIntegrityState,
  effectiveFileAvailability,
  evaluateStorageResilience,
  summarizeStorageLocation,
  validateTransferPlan,
} from './storage.ts';
import { evaluateRightsContext, getDefaultRightsContext } from './rights.ts';
import { calculateDependencyImpact, resolveUsageDependencies } from './dependencies.ts';
import { classifyRelinkCandidate } from './relink.ts';
import { resolveDuplicateWithMetadata } from './duplicates.ts';
import { buildIngestPlan } from './ingest.ts';
import { buildPortabilityManifest } from './portability.ts';
import {
  buildCrossModuleHandoff,
  buildLibraryAdvisorInsights,
  LIBRARY_REGISTRY_STATS,
  resolveLibrarySkillAdapters,
} from './skills.ts';

interface EditableUndoSnapshot {
  label: string;
  assets: LibraryWorkspaceDataset['assets'];
  metadata: LibraryWorkspaceDataset['metadata'];
  collections: LibraryWorkspaceDataset['collections'];
  memberships: LibraryWorkspaceDataset['memberships'];
  duplicates: LibraryWorkspaceDataset['duplicates'];
}

export interface BulkPreflightResult {
  action:
    | 'add-tag'
    | 'remove-tag'
    | 'add-collection'
    | 'remove-collection'
    | 'archive'
    | 'restore'
    | 'update-notes';
  scopeLabel: string;
  targetIds: ID[];
  eligibleIds: ID[];
  ineligible: { assetId: ID; displayName: string; reason: string }[];
  warnings: string[];
  canCommit: boolean;
}

export interface LibraryStoreInit {
  dataset: LibraryWorkspaceDataset;
  workspaceId: ID;
  scoped?: boolean;
}

export class LibraryStore {
  readonly scopedSession: boolean;
  dataset = $state<LibraryWorkspaceDataset>(createLibraryFixtures());
  workspaceId = $state<ID>('climate-doc');

  // Explorer & Browser UI State
  query = $state('');
  category = $state<LibraryCategoryFilter>('all');
  activeCollectionId = $state<ID>('');
  activeProjectId = $state<ID>('');
  activeStorageId = $state<ID>('');
  statusView = $state<ExplorerStatusView>('all');
  viewMode = $state<BrowserViewMode>('grid');
  sortBy = $state<LibrarySortKey>('updated');
  density = $state<'comfortable' | 'compact'>('comfortable');
  pageSize = $state<number>(12);
  pageIndex = $state<number>(0);

  // Selection State (explicitly separating primary inspected asset vs bulk multi-selection)
  selectedAssetId = $state<ID>('ASSET-VID-004827');
  selectedVersionId = $state<ID>('');
  selectedFileInstanceId = $state<ID>('');
  selectedIds = $state<ID[]>([]);

  // Inspector & Panel Visibility
  inspectorTab = $state<InspectorTab>('overview');
  dockOpen = $state(true);
  dockFilter = $state<'all' | AssetOperationKind>('all');
  explorerDrawerOpen = $state(false);
  inspectorDrawerOpen = $state(false);

  // Contextual Rights Evaluation Controls (per-context, never global green flag)
  rightsProjectId = $state<ID>('proj-s01');
  rightsIntendedUse = $state<string>('editorial-documentary');
  rightsPlatform = $state<string>('YouTube / Streaming');
  rightsTerritory = $state<string>('Global');
  rightsCommercialUse = $state<boolean>(true);
  rightsEvaluationDate = $state<string>('2026-11-24');

  // Dependency Impact Operation Simulator
  impactOperation = $state<DependencyImpactReport['operation']>('change-current-version');

  // Active Modals
  ingestOpen = $state(false);
  relinkOpen = $state(false);
  duplicatesOpen = $state(false);
  bulkOpen = $state(false);
  portabilityOpen = $state(false);
  advisorOpen = $state(false);
  handoffPreview = $state<CrossModuleHandoffPreview | null>(null);
  transferPlanPreview = $state<StorageTransferPlan | null>(null);

  // Notifications & In-Memory Undo/Redo (preserving immutable historical receipts & version lineage)
  notice = $state('');
  undoStack = $state<EditableUndoSnapshot[]>([]);
  redoStack = $state<EditableUndoSnapshot[]>([]);
  private serial = 100;

  // Read-only Skills Map adapters
  readonly skillAdapters = resolveLibrarySkillAdapters();
  readonly registryStats = LIBRARY_REGISTRY_STATS;

  constructor(init?: LibraryStoreInit) {
    this.scopedSession = Boolean(init?.scoped);
    if (init) {
      this.dataset = init.dataset;
      this.workspaceId = init.workspaceId;
      this.selectedAssetId = init.dataset.assets[0]?.id ?? '';
      this.selectedVersionId = init.dataset.assets[0]?.currentVersionId ?? '';
      this.rightsProjectId = init.dataset.projects[0]?.id ?? '';
    }
  }

  // --- Workspace-Scoped Derived Collections ---
  workspaceInfo = $derived(
    this.dataset.workspaces.find((w) => w.id === this.workspaceId) ?? this.dataset.workspaces[0],
  );

  workspaceProjects = $derived(
    this.dataset.projects.filter((p) => p.workspaceId === this.workspaceId),
  );

  workspaceStorage = $derived(
    this.dataset.storageLocations.filter((s) => s.workspaceId === this.workspaceId),
  );

  storageStats = $derived(
    this.workspaceStorage.map((loc) => summarizeStorageLocation(loc, this.dataset)),
  );

  workspaceCollections = $derived(
    this.dataset.collections.filter((c) => c.workspaceId === this.workspaceId),
  );

  workspaceAssets = $derived(this.dataset.assets.filter((a) => a.workspaceId === this.workspaceId));

  workspaceIngestSources = $derived(
    this.dataset.ingestSources.filter((s) => s.workspaceId === this.workspaceId),
  );

  workspaceDuplicates = $derived(
    this.dataset.duplicates
      .filter((d) => d.workspaceId === this.workspaceId)
      .map((d) => resolveDuplicateWithMetadata(d, this.dataset)),
  );

  workspaceOperations = $derived(
    this.dataset.operations.filter((op) => op.workspaceId === this.workspaceId),
  );

  filteredOperations = $derived(
    this.dockFilter === 'all'
      ? this.workspaceOperations
      : this.workspaceOperations.filter((op) => op.kind === this.dockFilter),
  );

  workspaceOperationReceipts = $derived(
    this.dataset.operationReceipts.filter((r) => r.workspaceId === this.workspaceId),
  );

  workspaceActivity = $derived(
    this.dataset.activity.filter((a) => a.workspaceId === this.workspaceId).slice(0, 14),
  );

  // Derived enrichment for every asset in active workspace
  enrichedWorkspaceAssets = $derived.by(() => {
    const metaById = new Map(this.dataset.metadata.map((m) => [m.id, m]));
    const verById = new Map(this.dataset.versions.map((v) => [v.id, v]));
    const provByAsset = new Map(this.dataset.provenances.map((p) => [p.assetId, p]));
    const proj =
      this.workspaceProjects.find((p) => p.id === (this.activeProjectId || this.rightsProjectId)) ??
      this.workspaceProjects[0];

    return this.workspaceAssets.map((asset) => {
      const metadata = metaById.get(asset.canonicalMetadataId);
      const currentVersion = verById.get(asset.currentVersionId);
      const versionCount = this.dataset.versions.filter((v) => v.assetId === asset.id).length;
      const originals = getOriginalFilesForVersion(asset.currentVersionId, this.dataset);
      const primaryFile = originals[0];
      const availability = deriveAssetAvailability(asset, this.dataset, asset.currentVersionId);
      const integrity = deriveIntegrityState(asset, this.dataset, asset.currentVersionId);
      const resilience = evaluateStorageResilience(asset, this.dataset, asset.currentVersionId);
      const usageSummary = resolveUsageDependencies(asset.id, this.dataset, this.workspaceId);
      const provenance = provByAsset.get(asset.id);
      const rightsCtx = getDefaultRightsContext(
        this.workspaceId,
        proj?.id ?? 'default',
        asset.id,
        asset.currentVersionId,
        {
          intendedUse: proj?.intendedUse ?? this.rightsIntendedUse,
          platform: proj?.platform ?? this.rightsPlatform,
          territory: proj?.territory ?? this.rightsTerritory,
          commercialUse: proj?.commercialUse ?? this.rightsCommercialUse,
          evaluationDate: this.rightsEvaluationDate,
        },
      );
      const rights = evaluateRightsContext(rightsCtx, this.dataset.licenses, provenance);
      const collectionIds = this.dataset.memberships
        .filter((m) => m.assetId === asset.id)
        .map((m) => m.collectionId);
      const storageIds = [
        ...new Set(
          this.dataset.fileInstances
            .filter((f) => {
              const { owner } = f;
              if (owner.kind === 'original') {
                return this.dataset.versions.some(
                  (v) => v.id === owner.assetVersionId && v.assetId === asset.id,
                );
              }
              return this.dataset.renditions.some(
                (r) =>
                  r.id === owner.renditionId &&
                  this.dataset.versions.some(
                    (v) => v.id === r.sourceVersionId && v.assetId === asset.id,
                  ),
              );
            })
            .map((f) => f.storageLocationId),
        ),
      ];
      const hasDuplicate = this.dataset.duplicates.some(
        (d) =>
          d.workspaceId === this.workspaceId &&
          (d.assetAId === asset.id || d.assetBId === asset.id),
      );

      return {
        asset,
        metadata,
        currentVersion,
        versionCount,
        primaryFile,
        sizeBytes: primaryFile?.sizeBytes ?? 0,
        availability,
        integrity,
        resilience,
        usageSummary,
        provenance,
        rights,
        collectionIds,
        storageIds,
        hasDuplicate,
      };
    });
  });

  // Dynamic category counts derived strictly from active workspace assets (never hardcoded!)
  categoryCounts = $derived.by(() => {
    const activeScoped = this.enrichedWorkspaceAssets.filter(
      (e) => this.statusView === 'archived' || e.asset.lifecycleState !== 'archived',
    );
    return {
      all: activeScoped.length,
      video: activeScoped.filter((e) => e.asset.mediaType === 'video').length,
      image: activeScoped.filter((e) => e.asset.mediaType === 'image').length,
      audio: activeScoped.filter((e) => e.asset.mediaType === 'audio').length,
      graphics: activeScoped.filter((e) => e.asset.mediaType === 'graphics').length,
      archive: activeScoped.filter((e) => e.asset.mediaType === 'archive').length,
      other: activeScoped.filter((e) => e.asset.mediaType === 'other').length,
    };
  });

  // Dynamic Explorer status counters
  statusCounts = $derived.by(() => {
    const items = this.enrichedWorkspaceAssets;
    return {
      recentImports: items.filter((e) => e.asset.recentImport).length,
      missingOffline: items.filter(
        (e) =>
          e.availability === 'missing' ||
          e.availability === 'offline' ||
          e.availability === 'corrupt',
      ).length,
      rightsReview: items.filter((e) => e.rights.status !== 'CLEARED_FOR_USE').length,
      archived: items.filter((e) => e.asset.lifecycleState === 'archived').length,
      needsIntegrity: items.filter((e) => e.integrity !== 'verified').length,
      duplicateCandidates: items.filter((e) => e.hasDuplicate).length,
    };
  });

  // Filtered + sorted assets
  filteredAssets = $derived.by(() => {
    const q = this.query.trim().toLowerCase();
    const storageNameById = new Map(
      this.workspaceStorage.map((s) => [s.id, s.displayName.toLowerCase()]),
    );
    const collectionNameById = new Map(
      this.workspaceCollections.map((c) => [c.id, c.name.toLowerCase()]),
    );
    const projectNameById = new Map(
      this.workspaceProjects.map((p) => [p.id, p.name.toLowerCase()]),
    );

    const filtered = this.enrichedWorkspaceAssets.filter((item) => {
      // Archived lifecycle state hidden from default All unless explicitly viewing Archived Assets or searching/collection-filtering archived
      if (this.statusView === 'archived') {
        if (item.asset.lifecycleState !== 'archived') return false;
      } else if (
        this.statusView === 'all' &&
        !this.activeCollectionId &&
        item.asset.lifecycleState === 'archived'
      ) {
        return false;
      }

      if (this.category !== 'all' && item.asset.mediaType !== this.category) return false;
      if (this.activeCollectionId && !item.collectionIds.includes(this.activeCollectionId)) {
        return false;
      }
      if (this.activeProjectId && !item.usageSummary.projectIds.includes(this.activeProjectId)) {
        return false;
      }
      if (this.activeStorageId && !item.storageIds.includes(this.activeStorageId)) {
        return false;
      }

      if (this.statusView === 'recent-imports' && !item.asset.recentImport) return false;
      if (
        this.statusView === 'missing-offline' &&
        !['missing', 'offline', 'corrupt'].includes(item.availability)
      ) {
        return false;
      }
      if (this.statusView === 'rights-review' && item.rights.status === 'CLEARED_FOR_USE') {
        return false;
      }
      if (this.statusView === 'needs-integrity' && item.integrity === 'verified') return false;
      if (this.statusView === 'duplicate-candidates' && !item.hasDuplicate) return false;

      if (q) {
        const hay = [
          item.asset.displayName,
          item.asset.id,
          item.asset.mediaType,
          item.asset.lifecycleState,
          ...item.asset.tags,
          item.metadata?.originalFilename ?? '',
          item.metadata?.description ?? '',
          item.metadata?.notes ?? '',
          item.metadata?.technical.containerFormat ?? '',
          item.metadata?.technical.codec ?? '',
          ...Object.values(item.metadata?.customFields ?? {}),
          ...item.collectionIds.map((id) => collectionNameById.get(id) ?? ''),
          ...item.usageSummary.projectIds.map((id) => projectNameById.get(id) ?? ''),
          ...item.storageIds.map((id) => storageNameById.get(id) ?? ''),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const availabilityRank: Record<string, number> = {
      online: 0,
      verifying: 1,
      offline: 2,
      unknown: 3,
      missing: 4,
      corrupt: 5,
    };

    return filtered.toSorted((a, b) => {
      if (this.sortBy === 'name') {
        return a.asset.displayName.localeCompare(b.asset.displayName);
      }
      if (this.sortBy === 'size') {
        return b.sizeBytes - a.sizeBytes || a.asset.id.localeCompare(b.asset.id);
      }
      if (this.sortBy === 'usage') {
        return (
          b.usageSummary.usages.length - a.usageSummary.usages.length ||
          a.asset.id.localeCompare(b.asset.id)
        );
      }
      if (this.sortBy === 'availability') {
        return (
          (availabilityRank[a.availability] ?? 9) - (availabilityRank[b.availability] ?? 9) ||
          a.asset.id.localeCompare(b.asset.id)
        );
      }
      if (this.sortBy === 'type') {
        return (
          a.asset.mediaType.localeCompare(b.asset.mediaType) ||
          a.asset.displayName.localeCompare(b.asset.displayName)
        );
      }
      // updated (default)
      return (
        b.asset.updatedAt.localeCompare(a.asset.updatedAt) || a.asset.id.localeCompare(b.asset.id)
      );
    });
  });

  // Pagination
  totalPages = $derived(Math.max(1, Math.ceil(this.filteredAssets.length / this.pageSize)));
  safePageIndex = $derived(Math.min(this.pageIndex, this.totalPages - 1));
  pagedAssets = $derived(
    this.filteredAssets.slice(
      this.safePageIndex * this.pageSize,
      (this.safePageIndex + 1) * this.pageSize,
    ),
  );

  // Storage View rows: physical File Instances for filtered assets
  storageViewRows = $derived.by(() => {
    const assetIds = new Set(this.filteredAssets.map((a) => a.asset.id));
    const versionById = new Map(this.dataset.versions.map((v) => [v.id, v]));
    const renditionById = new Map(this.dataset.renditions.map((r) => [r.id, r]));
    const assetById = new Map(this.workspaceAssets.map((a) => [a.id, a]));
    const storageById = new Map(this.workspaceStorage.map((s) => [s.id, s]));

    const rows: {
      file: FileInstance;
      asset: AssetRecord;
      versionLabel: string;
      versionId: ID;
      classification: 'Original' | string;
      storageName: string;
      effectiveAvailability: FileInstance['availability'];
    }[] = [];

    for (const file of this.dataset.fileInstances) {
      let versionId: ID | undefined;
      let classification = 'Original';
      if (file.owner.kind === 'original') {
        versionId = file.owner.assetVersionId;
      } else {
        const rnd = renditionById.get(file.owner.renditionId);
        versionId = rnd?.sourceVersionId;
        classification = rnd ? `Rendition (${rnd.kind})` : 'Rendition';
      }
      const ver = versionId ? versionById.get(versionId) : undefined;
      if (!ver || !assetIds.has(ver.assetId)) continue;
      const asset = assetById.get(ver.assetId);
      if (!asset) continue;
      const storage = storageById.get(file.storageLocationId);
      rows.push({
        file,
        asset,
        versionLabel: ver.versionLabel,
        versionId: ver.id,
        classification,
        storageName: storage?.displayName ?? file.storageLocationId,
        effectiveAvailability: effectiveFileAvailability(file, storage),
      });
    }
    return rows;
  });

  // Active inspected asset (preventing stale selection across workspaces/filters)
  selectedEntry = $derived(
    this.enrichedWorkspaceAssets.find((e) => e.asset.id === this.selectedAssetId) ??
      this.filteredAssets[0] ??
      this.enrichedWorkspaceAssets[0],
  );

  selectedAsset = $derived(this.selectedEntry?.asset);

  selectedAssetVersions = $derived(
    this.selectedAsset
      ? this.dataset.versions
          .filter((v) => v.assetId === this.selectedAsset!.id)
          .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
      : [],
  );

  activeVersion = $derived(
    this.selectedAssetVersions.find((v) => v.id === this.selectedVersionId) ??
      this.selectedAssetVersions.find((v) => v.id === this.selectedAsset?.currentVersionId) ??
      this.selectedAssetVersions[0],
  );

  selectedAssetRenditions = $derived(
    this.selectedAsset ? resolveRenditions(this.selectedAsset, this.dataset) : [],
  );

  selectedAssetApprovals = $derived(
    this.selectedAsset
      ? this.dataset.approvals.filter((a) => a.assetId === this.selectedAsset!.id)
      : [],
  );

  selectedAssetLicenses = $derived(
    this.selectedAsset
      ? this.dataset.licenses.filter((l) => l.assetId === this.selectedAsset!.id)
      : [],
  );

  selectedAssetReceipts = $derived(
    this.selectedAsset
      ? this.dataset.verificationReceipts.filter((r) => r.assetId === this.selectedAsset!.id)
      : [],
  );

  selectedAssetFiles = $derived.by(() => {
    if (!this.selectedAsset) return [];
    const versionIds = new Set(this.selectedAssetVersions.map((v) => v.id));
    const renditionIds = new Set(this.selectedAssetRenditions.map((r) => r.rendition.id));
    return this.dataset.fileInstances.filter(
      (f) =>
        (f.owner.kind === 'original' && versionIds.has(f.owner.assetVersionId)) ||
        (f.owner.kind === 'rendition' && renditionIds.has(f.owner.renditionId)),
    );
  });

  selectedAssetResilience = $derived(
    this.selectedAsset && this.activeVersion
      ? evaluateStorageResilience(this.selectedAsset, this.dataset, this.activeVersion.id)
      : null,
  );

  // Interactive contextual Rights Evaluation for selected asset
  selectedRightsContext = $derived<AssetUsageContext | null>(
    this.selectedAsset && this.activeVersion
      ? {
          workspaceId: this.workspaceId,
          projectId: this.rightsProjectId || this.workspaceProjects[0]?.id || 'default',
          assetId: this.selectedAsset.id,
          assetVersionId: this.activeVersion.id,
          intendedUse: this.rightsIntendedUse,
          platform: this.rightsPlatform,
          territory: this.rightsTerritory,
          commercialUse: this.rightsCommercialUse,
          evaluationDate: this.rightsEvaluationDate,
        }
      : null,
  );

  selectedRightsEvaluation = $derived<RightsEvaluation | null>(
    this.selectedRightsContext
      ? evaluateRightsContext(
          this.selectedRightsContext,
          this.dataset.licenses,
          this.selectedEntry?.provenance,
        )
      : null,
  );

  selectedImpactReport = $derived<DependencyImpactReport | null>(
    this.selectedAsset
      ? calculateDependencyImpact(this.selectedAsset.id, this.impactOperation, this.dataset)
      : null,
  );

  selectedAssetRelinkEvaluations = $derived.by(() => {
    const candidates = this.dataset.relinkCandidates.filter(
      (c) => c.workspaceId === this.workspaceId,
    );
    return candidates.map((c) => classifyRelinkCandidate(c, this.dataset, candidates));
  });

  advisorInsights = $derived(
    buildLibraryAdvisorInsights(this.workspaceId, this.dataset, this.selectedAsset),
  );

  canUndo = $derived(this.undoStack.length > 0);
  canRedo = $derived(this.redoStack.length > 0);

  // --- Undo/Redo (editable state only; immutable receipts & version lineage preserved) ---
  private pushUndo(label: string) {
    this.undoStack = [
      ...this.undoStack.slice(-24),
      {
        label,
        assets: structuredClone($state.snapshot(this.dataset.assets)),
        metadata: structuredClone($state.snapshot(this.dataset.metadata)),
        collections: structuredClone($state.snapshot(this.dataset.collections)),
        memberships: structuredClone($state.snapshot(this.dataset.memberships)),
        duplicates: structuredClone($state.snapshot(this.dataset.duplicates)),
      },
    ];
    this.redoStack = [];
  }

  undo() {
    const prev = this.undoStack.at(-1);
    if (!prev) return;
    this.redoStack = [
      ...this.redoStack,
      {
        label: prev.label,
        assets: structuredClone($state.snapshot(this.dataset.assets)),
        metadata: structuredClone($state.snapshot(this.dataset.metadata)),
        collections: structuredClone($state.snapshot(this.dataset.collections)),
        memberships: structuredClone($state.snapshot(this.dataset.memberships)),
        duplicates: structuredClone($state.snapshot(this.dataset.duplicates)),
      },
    ];
    this.undoStack = this.undoStack.slice(0, -1);
    this.dataset.assets = prev.assets;
    this.dataset.metadata = prev.metadata;
    this.dataset.collections = prev.collections;
    this.dataset.memberships = prev.memberships;
    this.dataset.duplicates = prev.duplicates;
    this.notice = `Undid: ${prev.label} (historical receipts and version lineage preserved).`;
  }

  redo() {
    const next = this.redoStack.at(-1);
    if (!next) return;
    this.undoStack = [
      ...this.undoStack,
      {
        label: next.label,
        assets: structuredClone($state.snapshot(this.dataset.assets)),
        metadata: structuredClone($state.snapshot(this.dataset.metadata)),
        collections: structuredClone($state.snapshot(this.dataset.collections)),
        memberships: structuredClone($state.snapshot(this.dataset.memberships)),
        duplicates: structuredClone($state.snapshot(this.dataset.duplicates)),
      },
    ];
    this.redoStack = this.redoStack.slice(0, -1);
    this.dataset.assets = next.assets;
    this.dataset.metadata = next.metadata;
    this.dataset.collections = next.collections;
    this.dataset.memberships = next.memberships;
    this.dataset.duplicates = next.duplicates;
    this.notice = `Redid: ${next.label}.`;
  }

  private logActivity(
    label: string,
    kind: LibraryWorkspaceDataset['activity'][number]['kind'],
    assetId?: ID,
    simulated = false,
  ) {
    this.dataset.activity = [
      {
        id: `LACT-${++this.serial}`,
        workspaceId: this.workspaceId,
        assetId,
        label,
        kind,
        timestamp: 'Just now (in-memory)',
        simulated,
      },
      ...this.dataset.activity,
    ];
  }

  // --- Workspace & Navigation Scope ---
  setWorkspace(nextWorkspaceId: ID) {
    if (nextWorkspaceId === this.workspaceId) return;
    if (!this.dataset.workspaces.some((w) => w.id === nextWorkspaceId)) return;
    this.workspaceId = nextWorkspaceId;
    this.clearFilters();
    this.selectedIds = [];
    const proj = this.dataset.projects.find((p) => p.workspaceId === nextWorkspaceId);
    if (proj) {
      this.applyProjectRightsContext(proj.id);
    }
    const first = this.dataset.assets.find((a) => a.workspaceId === nextWorkspaceId);
    this.selectedAssetId = first?.id ?? '';
    this.selectedVersionId = first?.currentVersionId ?? '';
    this.notice = `Switched Library workspace to ${this.workspaceInfo.name} (strict Workspace isolation active).`;
  }

  applyProjectRightsContext(projectId: ID) {
    const proj = this.dataset.projects.find(
      (p) => p.id === projectId && p.workspaceId === this.workspaceId,
    );
    if (!proj) return;
    this.rightsProjectId = proj.id;
    this.rightsIntendedUse = proj.intendedUse;
    this.rightsPlatform = proj.platform;
    this.rightsTerritory = proj.territory;
    this.rightsCommercialUse = proj.commercialUse;
  }

  clearFilters() {
    this.query = '';
    this.category = 'all';
    this.activeCollectionId = '';
    this.activeProjectId = '';
    this.activeStorageId = '';
    this.statusView = 'all';
    this.pageIndex = 0;
  }

  selectAsset(assetId: ID) {
    const asset = this.workspaceAssets.find((a) => a.id === assetId);
    if (!asset) return;
    this.selectedAssetId = asset.id;
    this.selectedVersionId = asset.currentVersionId;
  }

  stepSelectedAsset(delta: -1 | 1) {
    if (this.filteredAssets.length === 0) return;
    const idx = this.filteredAssets.findIndex((e) => e.asset.id === this.selectedAsset?.id);
    const nextIdx =
      idx === -1 ? 0 : (idx + delta + this.filteredAssets.length) % this.filteredAssets.length;
    this.selectAsset(this.filteredAssets[nextIdx].asset.id);
  }

  toggleSelection(assetId: ID) {
    this.selectedIds = this.selectedIds.includes(assetId)
      ? this.selectedIds.filter((id) => id !== assetId)
      : [...this.selectedIds, assetId];
  }

  selectVisible() {
    this.selectedIds = [
      ...new Set([...this.selectedIds, ...this.pagedAssets.map((e) => e.asset.id)]),
    ];
  }

  selectAllMatching() {
    this.selectedIds = this.filteredAssets.map((e) => e.asset.id);
  }

  clearSelection() {
    this.selectedIds = [];
  }

  // --- Collections (Manual membership only; never duplicates or deletes assets) ---
  createCollection(name: string, description = ''): ID | null {
    const trimmed = name.trim();
    if (!trimmed) return null;
    this.pushUndo(`Create collection "${trimmed}"`);
    const id = `COL-LOCAL-${++this.serial}`;
    const created: AssetCollection = {
      id,
      workspaceId: this.workspaceId,
      name: trimmed,
      description: description.trim() || 'User-managed Library collection (references only).',
      createdAt: '2026-11-24T17:40:00Z',
    };
    this.dataset.collections = [...this.dataset.collections, created];
    this.logActivity(`Created collection "${trimmed}"`, 'collection');
    this.notice = `Created Library collection "${trimmed}".`;
    return id;
  }

  renameCollection(collectionId: ID, nextName: string) {
    const trimmed = nextName.trim();
    const col = this.dataset.collections.find(
      (c) => c.id === collectionId && c.workspaceId === this.workspaceId,
    );
    if (!col || !trimmed || col.name === trimmed) return;
    this.pushUndo(`Rename collection "${col.name}"`);
    this.dataset.collections = this.dataset.collections.map((c) =>
      c.id === collectionId ? { ...c, name: trimmed } : c,
    );
    this.logActivity(`Renamed collection "${col.name}" → "${trimmed}"`, 'collection');
    this.notice = `Renamed collection to "${trimmed}".`;
  }

  deleteCollection(collectionId: ID) {
    const col = this.dataset.collections.find(
      (c) => c.id === collectionId && c.workspaceId === this.workspaceId,
    );
    if (!col) return;
    if (col.locked) {
      this.notice = `Collection "${col.name}" is locked and cannot be deleted.`;
      return;
    }
    this.pushUndo(`Delete collection "${col.name}"`);
    this.dataset.collections = this.dataset.collections.filter((c) => c.id !== collectionId);
    this.dataset.memberships = this.dataset.memberships.filter(
      (m) => m.collectionId !== collectionId,
    );
    if (this.activeCollectionId === collectionId) this.activeCollectionId = '';
    this.logActivity(`Deleted collection "${col.name}" (canonical assets preserved)`, 'collection');
    this.notice = `Deleted collection "${col.name}". Canonical Library assets were NOT deleted.`;
  }

  toggleCollectionMembership(assetId: ID, collectionId: ID) {
    const asset = this.workspaceAssets.find((a) => a.id === assetId);
    const col = this.workspaceCollections.find((c) => c.id === collectionId);
    if (!asset || !col) return;
    const existing = this.dataset.memberships.find(
      (m) => m.assetId === assetId && m.collectionId === collectionId,
    );
    this.pushUndo(
      existing
        ? `Remove "${asset.displayName}" from "${col.name}"`
        : `Add "${asset.displayName}" to "${col.name}"`,
    );
    if (existing) {
      this.dataset.memberships = this.dataset.memberships.filter((m) => m.id !== existing.id);
      this.logActivity(
        `Removed "${asset.displayName}" from collection "${col.name}" (asset preserved)`,
        'collection',
        asset.id,
      );
      this.notice = `Removed membership from "${col.name}". Canonical asset "${asset.id}" remains intact.`;
    } else {
      this.dataset.memberships = [
        ...this.dataset.memberships,
        { id: `MEM-${++this.serial}`, collectionId, assetId, addedAt: '2026-11-24' },
      ];
      this.logActivity(
        `Added "${asset.displayName}" to collection "${col.name}"`,
        'collection',
        asset.id,
      );
      this.notice = `Added "${asset.displayName}" to "${col.name}".`;
    }
  }

  // --- Local Metadata Editing (Identity, checksums, lineage, receipts remain immutable) ---
  updateAssetMetadata(
    assetId: ID,
    patch: {
      displayName?: string;
      tags?: string[];
      description?: string;
      notes?: string;
    },
  ) {
    const asset = this.workspaceAssets.find((a) => a.id === assetId);
    if (!asset) return;
    const nextName = patch.displayName?.trim() || asset.displayName;
    this.pushUndo(`Edit metadata on "${asset.displayName}"`);
    this.dataset.assets = this.dataset.assets.map((a) =>
      a.id === assetId
        ? {
            ...a,
            displayName: nextName,
            tags: patch.tags
              ? [...new Set(patch.tags.map((t) => t.trim()).filter(Boolean))]
              : a.tags,
            updatedAt: '2026-11-24T17:45:00Z',
          }
        : a,
    );
    this.dataset.metadata = this.dataset.metadata.map((m) =>
      m.id === asset.canonicalMetadataId
        ? {
            ...m,
            description: patch.description !== undefined ? patch.description : m.description,
            notes: patch.notes !== undefined ? patch.notes : m.notes,
          }
        : m,
    );
    this.logActivity(
      `Updated local metadata on ${asset.id} (canonical ID & downstream refs unchanged)`,
      'metadata',
      asset.id,
    );
    this.notice = `Saved local metadata for ${asset.id}. Asset ID and downstream version bindings are unchanged.`;
  }

  // --- Asset Versions & Renditions (Never rewrites history or mutates pinned Studio refs) ---
  createSimulatedVersion(assetId: ID, summary: string) {
    const asset = this.workspaceAssets.find((a) => a.id === assetId);
    if (!asset || !summary.trim()) return;
    const versions = this.dataset.versions.filter((v) => v.assetId === asset.id);
    const nextNum = versions.length + 1;
    const nextVersionId = `VER-${asset.id.split('-').pop()}-v${nextNum}`;
    const nextLabel = `v${nextNum}`;
    const parentVersionId = asset.currentVersionId;
    const prevFile = getOriginalFilesForVersion(parentVersionId, this.dataset)[0];
    const storageId = prevFile?.storageLocationId ?? this.workspaceStorage[0]?.id ?? 'st-cl-nas';

    const newVersion = {
      id: nextVersionId,
      assetId: asset.id,
      versionLabel: nextLabel,
      parentVersionId,
      summary: summary.trim(),
      createdAt: '2026-11-24T17:50:00Z',
      contentFingerprint:
        `simver${nextNum}${asset.id.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}0000000000000000000000000000`.slice(
          0,
          64,
        ),
    };

    const newFile: FileInstance = {
      id: `FI-SIM-${++this.serial}`,
      owner: { kind: 'original', assetVersionId: nextVersionId },
      storageLocationId: storageId,
      relativePath: prevFile
        ? prevFile.relativePath.replace(/(\.[a-z0-9]+)$/i, `_${nextLabel}$1`)
        : `production/versions/${asset.id}_${nextLabel}`,
      sizeBytes: prevFile?.sizeBytes ?? 120_000_000,
      sha256: newVersion.contentFingerprint,
      availability: 'online',
      integrityState: 'unverified',
    };

    this.dataset.versions = [...this.dataset.versions, newVersion];
    this.dataset.fileInstances = [...this.dataset.fileInstances, newFile];
    this.dataset.assets = this.dataset.assets.map((a) =>
      a.id === asset.id
        ? { ...a, currentVersionId: nextVersionId, updatedAt: '2026-11-24T17:50:00Z' }
        : a,
    );
    this.selectedVersionId = nextVersionId;
    this.logActivity(
      `Registered simulated ${nextLabel} on ${asset.id}; pinned downstream references remain unchanged`,
      'version',
      asset.id,
      true,
    );
    this.notice = `Simulated ${nextLabel} registered on ${asset.id}. Pinned Studio/Blueprint versions stay untouched; renditions & Media Intelligence indexes require update.`;
  }

  setCurrentVersion(assetId: ID, versionId: ID) {
    const asset = this.workspaceAssets.find((a) => a.id === assetId);
    const target = this.dataset.versions.find((v) => v.id === versionId && v.assetId === assetId);
    if (!asset || !target || asset.currentVersionId === versionId) return;
    this.pushUndo(`Set current version of ${asset.displayName} to ${target.versionLabel}`);
    this.dataset.assets = this.dataset.assets.map((a) =>
      a.id === assetId
        ? { ...a, currentVersionId: versionId, updatedAt: '2026-11-24T17:51:00Z' }
        : a,
    );
    this.selectedVersionId = versionId;
    this.logActivity(
      `Restored ${target.versionLabel} as current reference on ${asset.id} (historical lineage preserved)`,
      'version',
      asset.id,
    );
    this.notice = `Set current version to ${target.versionLabel}. Historical versions and pinned downstream references are preserved.`;
  }

  simulateRegenerateRendition(
    assetId: ID,
    versionId: ID,
    kind: 'proxy' | 'thumbnail' | 'waveform' | 'preview',
  ) {
    const asset = this.workspaceAssets.find((a) => a.id === assetId);
    const version = this.dataset.versions.find((v) => v.id === versionId && v.assetId === assetId);
    const localStorage =
      this.workspaceStorage.find((s) => s.connectivity === 'online') ?? this.workspaceStorage[0];
    if (!asset || !version || !localStorage) return;

    const rndId = `RND-SIM-${++this.serial}`;
    const ext = kind === 'proxy' ? 'mp4' : kind === 'waveform' ? 'json' : 'png';
    this.dataset.renditions = [
      ...this.dataset.renditions,
      {
        id: rndId,
        sourceVersionId: version.id,
        kind,
        label: `${asset.displayName}_${version.versionLabel}_${kind}.${ext} (Simulated)`,
        formatLabel: `Simulated ${kind} · source ${version.versionLabel}`,
        generatorVersion: 'sim-frontend-rendition-0.1',
        createdAt: '2026-11-24T17:52:00Z',
      },
    ];
    this.dataset.fileInstances = [
      ...this.dataset.fileInstances,
      {
        id: `FI-RND-${++this.serial}`,
        owner: { kind: 'rendition', renditionId: rndId },
        storageLocationId: localStorage.id,
        relativePath: `renditions/${kind}/${asset.id}_${version.versionLabel}.${ext}`,
        sizeBytes: kind === 'proxy' ? 320_000_000 : 480_000,
        availability: 'online',
        integrityState: 'verified',
        lastVerifiedAt: '2026-11-24T17:52:00Z',
      },
    ];
    this.logActivity(
      `Simulated ${kind} rendition registration for ${asset.id} (${version.versionLabel}) — no media encoded`,
      'version',
      asset.id,
      true,
    );
    this.notice = `Simulated ${kind} rendition registered for ${version.versionLabel}. No actual media transcoding ran.`;
  }

  // --- Simulated Integrity Verification ---
  requestSimulatedIntegrityCheck(fileInstanceId: ID) {
    const file = this.dataset.fileInstances.find((f) => f.id === fileInstanceId);
    if (!file) return;
    const storage = this.dataset.storageLocations.find((s) => s.id === file.storageLocationId);
    const eff = effectiveFileAvailability(file, storage);

    const { owner } = file;
    const versionId =
      owner.kind === 'original'
        ? owner.assetVersionId
        : this.dataset.renditions.find((r) => r.id === owner.renditionId)?.sourceVersionId;
    const version = versionId ? this.dataset.versions.find((v) => v.id === versionId) : undefined;
    if (!version) return;

    const expected = version.contentFingerprint;
    const observed = file.sha256;
    let result: 'verified' | 'mismatch' | 'unavailable' = 'unavailable';
    let nextIntegrity = file.integrityState;
    let note: string;

    if (eff === 'offline' || eff === 'missing') {
      result = 'unavailable';
      note = `Cannot verify while storage/file availability is "${eff}" (simulated).`;
    } else if (expected && observed && expected !== observed) {
      result = 'mismatch';
      nextIntegrity = 'mismatch';
      note = 'Simulated SHA-256 fixture mismatch detected; original copy marked corrupt/mismatch.';
    } else if (expected && observed && expected === observed) {
      result = 'verified';
      nextIntegrity = 'verified';
      note = 'Simulated SHA-256 fixture match confirmed (no OS disk scan occurred).';
    } else {
      result = 'unavailable';
      nextIntegrity = 'unverified';
      note = 'Expected or observed checksum fixture unavailable.';
    }

    const receiptId = `VR-SIM-${++this.serial}`;
    this.dataset.verificationReceipts = [
      {
        id: receiptId,
        fileInstanceId: file.id,
        assetId: version.assetId,
        assetVersionId: version.id,
        expectedSha256: expected,
        observedSha256: observed,
        method: 'SHA-256 fixture comparison (simulated)',
        timestamp: '2026-11-24T17:53:00Z',
        result,
        provenance: 'Library V7 Local Simulator',
        simulated: true,
        note,
      },
      ...this.dataset.verificationReceipts,
    ];
    this.dataset.fileInstances = this.dataset.fileInstances.map((f) =>
      f.id === file.id
        ? {
            ...f,
            integrityState: nextIntegrity,
            lastVerifiedAt: result === 'verified' ? '2026-11-24T17:53:00Z' : f.lastVerifiedAt,
          }
        : f,
    );
    this.logActivity(
      `Simulated integrity check (${result}) on ${file.id}`,
      'storage',
      version.assetId,
      true,
    );
    this.notice = `Simulated verification receipt ${receiptId} recorded: ${result.toUpperCase()}. No local disk was read.`;
  }

  // --- Safe Archive / Retire / Restore / Remove File Instance ---
  applyLifecycleState(assetId: ID, action: 'archive' | 'retire' | 'restore') {
    const proposal = validateArchiveProposal(assetId, action, this.dataset);
    if (!proposal.valid) {
      this.notice = proposal.warnings[0] ?? 'Unable to apply lifecycle transition.';
      return;
    }
    const nextState =
      action === 'restore' ? 'active' : action === 'retire' ? 'retired' : 'archived';
    const asset = this.workspaceAssets.find((a) => a.id === assetId);
    if (!asset) return;
    this.pushUndo(`${action} "${asset.displayName}"`);
    this.dataset.assets = this.dataset.assets.map((a) =>
      a.id === assetId ? { ...a, lifecycleState: nextState, updatedAt: '2026-11-24T17:54:00Z' } : a,
    );
    this.logActivity(
      `Changed lifecycle state of ${asset.id} to "${nextState}" (identity, versions, rights & references preserved)`,
      'storage',
      asset.id,
    );
    this.notice = `Asset "${asset.displayName}" marked ${nextState}. Identity, historical versions, license records and downstream references remain intact.`;
  }

  previewFileTransferOrRemoval(
    assetId: ID,
    versionId: ID,
    fileInstanceId: ID,
    action: 'copy' | 'move' | 'remove',
    targetStorageId?: ID,
  ): StorageTransferPlan | null {
    const asset = this.workspaceAssets.find((a) => a.id === assetId);
    const file = this.dataset.fileInstances.find((f) => f.id === fileInstanceId);
    if (!asset || !file) return null;
    const plan = validateTransferPlan({
      id: `XFER-${++this.serial}`,
      asset,
      versionId,
      fileInstance: file,
      action,
      targetStorageId,
      dataset: this.dataset,
    });
    this.transferPlanPreview = plan;
    return plan;
  }

  commitSimulatedTransferPlan(): boolean {
    const plan = this.transferPlanPreview;
    if (!plan || !plan.valid || plan.blocked) {
      this.notice = plan?.errors[0] ?? 'Blocked: simulated storage operation cannot proceed.';
      return false;
    }
    const sourceFile = this.dataset.fileInstances.find((f) => f.id === plan.fileInstanceId);
    if (!sourceFile) return false;

    if (plan.action === 'remove') {
      this.dataset.fileInstances = this.dataset.fileInstances.filter(
        (f) => f.id !== plan.fileInstanceId,
      );
      this.logActivity(
        `Simulated removal of File Instance ${plan.fileInstanceId} (safe redundancy verified; no OS file deleted)`,
        'storage',
        plan.assetId,
        true,
      );
      this.notice = `Simulated removal of ${plan.fileInstanceId} completed. Redundant verified original remains intact; no real disk file was deleted.`;
    } else if (plan.action === 'copy' && plan.targetStorageId) {
      const copied: FileInstance = {
        ...structuredClone($state.snapshot(sourceFile)),
        id: `FI-COPY-${++this.serial}`,
        storageLocationId: plan.targetStorageId,
        availability: 'online',
        integrityState: 'verified',
        lastVerifiedAt: '2026-11-24T17:55:00Z',
      };
      this.dataset.fileInstances = [...this.dataset.fileInstances, copied];
      this.logActivity(
        `Simulated replica ${copied.id} registered on ${plan.targetStorageId} (no real copy ran)`,
        'storage',
        plan.assetId,
        true,
      );
      this.notice = `Simulated replica ${copied.id} registered. Logical Asset ID and Version ID remain unchanged.`;
    } else if (plan.action === 'move' && plan.targetStorageId) {
      this.dataset.fileInstances = this.dataset.fileInstances.map((f) =>
        f.id === plan.fileInstanceId
          ? {
              ...f,
              storageLocationId: plan.targetStorageId!,
              historicalPaths: [
                ...(f.historicalPaths ?? []),
                `${f.storageLocationId}:${f.relativePath}`,
              ],
            }
          : f,
      );
      this.logActivity(
        `Simulated relocation of ${plan.fileInstanceId} → ${plan.targetStorageId} (Asset ID preserved)`,
        'storage',
        plan.assetId,
        true,
      );
      this.notice = `Simulated relocation completed for ${plan.fileInstanceId}. Asset ID "${plan.assetId}" is unchanged.`;
    }

    this.dataset.operationReceipts = [
      {
        id: `OR-SIM-${++this.serial}`,
        operationId: plan.id,
        workspaceId: this.workspaceId,
        kind: 'transfer',
        targetIds: [plan.assetId],
        outcome: 'succeeded',
        timestamp: '2026-11-24T17:55:00Z',
        simulated: true,
        summary: `Simulated ${plan.action} on ${plan.fileInstanceId} (Asset ${plan.assetId}).`,
      },
      ...this.dataset.operationReceipts,
    ];
    this.transferPlanPreview = null;
    return true;
  }

  // --- Non-Destructive Ingest Simulation ---
  evaluateIngestPlan(params: {
    sourceId: ID;
    mode: IngestMode;
    displayName: string;
    targetStorageId: ID;
    collectionId?: ID;
    tags: string[];
    licenseDecision: 'unknown' | 'documented' | 'cleared-internal';
    duplicateReviewAcknowledged: boolean;
  }): IngestPlan {
    const source = this.workspaceIngestSources.find((s) => s.id === params.sourceId);
    return buildIngestPlan({
      id: `ING-PLAN-${params.sourceId}`,
      workspaceId: this.workspaceId,
      source,
      mode: params.mode,
      displayName: params.displayName,
      targetStorageId: params.targetStorageId,
      collectionId: params.collectionId || undefined,
      tags: params.tags,
      licenseDecision: params.licenseDecision,
      duplicateReviewAcknowledged: params.duplicateReviewAcknowledged,
      dataset: this.dataset,
    });
  }

  commitSimulatedIngest(plan: IngestPlan): boolean {
    if (!plan.valid) {
      this.dataset.ingestReceipts = [
        {
          id: `ING-REC-${++this.serial}`,
          planId: plan.id,
          workspaceId: this.workspaceId,
          mode: plan.mode,
          status: 'failed',
          timestamp: '2026-11-24T17:56:00Z',
          simulated: true,
          summary: `Simulated ingest blocked for "${plan.displayName}".`,
          errorMessage: plan.errors[0],
        },
        ...this.dataset.ingestReceipts,
      ];
      this.notice = `Ingest validation blocked: ${plan.errors[0]}`;
      return false;
    }

    const source = this.workspaceIngestSources.find((s) => s.id === plan.sourceId);
    if (!source) return false;

    const seq = ++this.serial;
    const assetId = `ASSET-${source.mediaType.slice(0, 3).toUpperCase()}-SIM${seq}`;
    const versionId = `VER-SIM${seq}-v1`;
    const metaId = `META-SIM${seq}`;
    const fileId = `FI-SIM${seq}-v1`;

    this.dataset.assets = [
      {
        id: assetId,
        workspaceId: this.workspaceId,
        displayName: plan.displayName,
        mediaType: source.mediaType,
        currentVersionId: versionId,
        canonicalMetadataId: metaId,
        tags: plan.tags.length > 0 ? plan.tags : ['Simulated Ingest'],
        lifecycleState: 'active',
        thumbnailPath: source.thumbnailPath,
        recentImport: true,
        createdAt: '2026-11-24T17:56:00Z',
        updatedAt: '2026-11-24T17:56:00Z',
      },
      ...this.dataset.assets,
    ];
    this.dataset.metadata = [
      ...this.dataset.metadata,
      {
        id: metaId,
        assetId,
        originalFilename: source.filename,
        description: `Registered via simulated ${plan.mode} from fixture "${source.filename}".`,
        notes: source.note,
        customFields: { ingestMode: plan.mode },
        technical: structuredClone($state.snapshot(source.technical)),
      },
    ];
    this.dataset.versions = [
      ...this.dataset.versions,
      {
        id: versionId,
        assetId,
        versionLabel: 'v1',
        summary: `Simulated ${plan.mode} registration`,
        createdAt: '2026-11-24T17:56:00Z',
        contentFingerprint: source.sha256,
      },
    ];
    this.dataset.fileInstances = [
      ...this.dataset.fileInstances,
      {
        id: fileId,
        owner: { kind: 'original', assetVersionId: versionId },
        storageLocationId: plan.targetStorageId,
        relativePath:
          plan.placementStrategy === 'managed-copy'
            ? `managed/ingest/${source.filename}`
            : source.relativePath,
        sizeBytes: source.sizeBytes,
        sha256: source.sha256,
        availability: 'online',
        integrityState: plan.verificationRequired ? 'verified' : 'unverified',
        lastVerifiedAt: plan.verificationRequired ? '2026-11-24T17:56:00Z' : undefined,
      },
    ];
    this.dataset.provenances = [
      ...this.dataset.provenances,
      {
        id: `PRV-SIM-${seq}`,
        assetId,
        originKind: source.originKind,
        source: source.provenanceSource,
        creatorOrOwner: 'Local Ingest Fixture',
        originalProvider: source.provenanceSource,
        acquisitionMethod: `Simulated ${plan.mode}`,
        acquisitionDate: '2026-11-24',
      },
    ];
    if (plan.licenseDecision !== 'unknown') {
      this.dataset.licenses = [
        ...this.dataset.licenses,
        {
          id: `LIC-SIM-${seq}`,
          assetId,
          provenanceSource: source.provenanceSource,
          licenseType:
            plan.licenseDecision === 'cleared-internal'
              ? 'Internal Production Cleared (Fixture)'
              : 'Documented License — Context Pending',
          allowedScopes: ['internal-education', 'editorial-documentary'],
          allowedPlatforms: ['Internal LMS', 'YouTube / Streaming'],
          allowedTerritories: ['Global', 'Internal'],
          commercialAllowed: plan.licenseDecision !== 'cleared-internal',
          restrictions: [],
          documentationOnly: plan.licenseDecision === 'documented',
        },
      ];
    }
    if (plan.collectionId) {
      this.dataset.memberships = [
        ...this.dataset.memberships,
        { id: `MEM-SIM-${seq}`, collectionId: plan.collectionId, assetId, addedAt: '2026-11-24' },
      ];
    }
    if (plan.verificationRequired) {
      this.dataset.verificationReceipts = [
        {
          id: `VR-SIM-${seq}`,
          fileInstanceId: fileId,
          assetId,
          assetVersionId: versionId,
          expectedSha256: source.sha256,
          observedSha256: source.observedDestinationSha256 ?? source.sha256,
          method: 'Simulated Verified Ingest SHA-256 check',
          timestamp: '2026-11-24T17:56:00Z',
          result: 'verified',
          provenance: 'Library V7 Ingest Simulator',
          simulated: true,
          note: 'Simulated checksum match verified prior to destination registration.',
        },
        ...this.dataset.verificationReceipts,
      ];
    }

    this.dataset.ingestReceipts = [
      {
        id: `ING-REC-${seq}`,
        planId: plan.id,
        workspaceId: this.workspaceId,
        assetId,
        assetVersionId: versionId,
        fileInstanceId: fileId,
        mode: plan.mode,
        status: 'succeeded',
        timestamp: '2026-11-24T17:56:00Z',
        simulated: true,
        summary: `Simulated ${plan.mode} registered ${assetId} (${plan.displayName}); no OS files copied.`,
      },
      ...this.dataset.ingestReceipts,
    ];
    this.selectAsset(assetId);
    this.logActivity(`Simulated ${plan.mode} registered ${assetId}`, 'operation', assetId, true);
    this.notice = `Simulated ${plan.mode} succeeded for ${assetId}. No real file copy occurred.`;
    return true;
  }

  cancelSimulatedIngest(planId: ID, displayName: string) {
    this.dataset.ingestReceipts = [
      {
        id: `ING-REC-${++this.serial}`,
        planId,
        workspaceId: this.workspaceId,
        mode: 'managed-copy',
        status: 'cancelled',
        timestamp: '2026-11-24T17:56:00Z',
        simulated: true,
        summary: `Cancelled simulated ingest for "${displayName}" — zero partial canonical records created.`,
      },
      ...this.dataset.ingestReceipts,
    ];
    this.ingestOpen = false;
    this.notice = `Cancelled simulated ingest for "${displayName}". No canonical asset records were created.`;
  }

  // --- Intelligent Relink Resolver ---
  confirmSimulatedRelink(candidateId: ID): boolean {
    const candidates = this.dataset.relinkCandidates.filter(
      (c) => c.workspaceId === this.workspaceId,
    );
    const candidate = candidates.find((c) => c.id === candidateId);
    if (!candidate) return false;
    const evaluation = classifyRelinkCandidate(candidate, this.dataset, candidates);
    if (!evaluation.canConfirmRelink) {
      this.notice = `Relink blocked (${evaluation.classification}): ${evaluation.mismatches[0] ?? 'insufficient evidence'}.`;
      return false;
    }

    const file = this.dataset.fileInstances.find((f) => f.id === candidate.missingFileInstanceId);
    if (!file) return false;
    const prevPath = file.relativePath;

    this.dataset.fileInstances = this.dataset.fileInstances.map((f) =>
      f.id === file.id
        ? {
            ...f,
            storageLocationId: candidate.storageLocationId,
            relativePath: candidate.relativePath,
            availability: 'online',
            integrityState:
              evaluation.classification === 'verified-content-match' ? 'verified' : 'unverified',
            lastVerifiedAt:
              evaluation.classification === 'verified-content-match'
                ? '2026-11-24T17:57:00Z'
                : f.lastVerifiedAt,
            historicalPaths: [...new Set([...(f.historicalPaths ?? []), prevPath])],
          }
        : f,
    );
    this.dataset.relinkDecisions = [
      {
        id: `REL-DEC-${++this.serial}`,
        workspaceId: this.workspaceId,
        assetId: candidate.assetId,
        assetVersionId: candidate.expectedVersionId,
        fileInstanceId: file.id,
        candidateId: candidate.id,
        previousPath: prevPath,
        nextPath: candidate.relativePath,
        classification: evaluation.classification,
        decision: 'confirmed-simulated',
        timestamp: '2026-11-24T17:57:00Z',
        simulated: true,
        note: `Simulated relink preserved Asset ID ${candidate.assetId} and version ${candidate.expectedVersionId}.`,
      },
      ...this.dataset.relinkDecisions,
    ];
    this.dataset.relinkCandidates = this.dataset.relinkCandidates.filter(
      (c) => c.missingFileInstanceId !== file.id,
    );
    this.dataset.operations = this.dataset.operations.map((op) =>
      op.kind === 'relink' && op.targetIds.includes(candidate.assetId)
        ? { ...op, state: 'succeeded', stepIndex: op.totalSteps, progress: 100 }
        : op,
    );
    this.logActivity(
      `Confirmed simulated relink on ${candidate.assetId} (${evaluation.classification}); Asset ID & version preserved`,
      'relink',
      candidate.assetId,
      true,
    );
    this.notice = `Simulated relink confirmed for ${candidate.assetId}. Original Asset ID, version binding and historical path preserved.`;
    return true;
  }

  // --- Duplicate Relationship Review (Never auto-merges or auto-deletes) ---
  setDuplicateDisposition(duplicateId: ID, disposition: DuplicateDisposition) {
    const dup = this.dataset.duplicates.find(
      (d) => d.id === duplicateId && d.workspaceId === this.workspaceId,
    );
    if (!dup) return;
    this.pushUndo(`Update duplicate disposition on ${duplicateId}`);
    this.dataset.duplicates = this.dataset.duplicates.map((d) =>
      d.id === duplicateId ? { ...d, disposition, reviewedAt: '2026-11-24T17:58:00Z' } : d,
    );
    this.logActivity(
      `Duplicate relationship ${duplicateId} marked "${disposition}" (no automatic merge/delete)`,
      'rights',
      dup.assetAId,
    );
    this.notice = `Recorded disposition "${disposition}" on ${duplicateId}. Separate canonical assets and rights records remain protected.`;
  }

  // --- Bulk Operations Preflight & Atomic Commit ---
  preflightBulkOperation(params: {
    action: BulkPreflightResult['action'];
    tagValue?: string;
    collectionId?: ID;
    notesValue?: string;
  }): BulkPreflightResult {
    const targetIds = this.selectedIds.filter((id) =>
      this.workspaceAssets.some((a) => a.id === id),
    );
    const eligibleIds: ID[] = [];
    const ineligible: BulkPreflightResult['ineligible'] = [];
    const warnings: string[] = [];

    for (const id of targetIds) {
      const asset = this.workspaceAssets.find((a) => a.id === id);
      if (!asset) continue;
      if (params.action === 'archive' && asset.lifecycleState === 'archived') {
        ineligible.push({
          assetId: id,
          displayName: asset.displayName,
          reason: 'Already archived.',
        });
        continue;
      }
      if (params.action === 'restore' && asset.lifecycleState === 'active') {
        ineligible.push({ assetId: id, displayName: asset.displayName, reason: 'Already active.' });
        continue;
      }
      if (
        (params.action === 'add-tag' || params.action === 'remove-tag') &&
        !params.tagValue?.trim()
      ) {
        ineligible.push({
          assetId: id,
          displayName: asset.displayName,
          reason: 'Tag value required.',
        });
        continue;
      }
      if (
        (params.action === 'add-collection' || params.action === 'remove-collection') &&
        !params.collectionId
      ) {
        ineligible.push({
          assetId: id,
          displayName: asset.displayName,
          reason: 'Target collection required.',
        });
        continue;
      }
      eligibleIds.push(id);
    }

    if (params.action === 'archive' && eligibleIds.length > 0) {
      warnings.push(
        'Archiving changes lifecycle visibility only; canonical IDs, versions, rights and downstream references remain intact.',
      );
    }
    if (ineligible.length > 0) {
      warnings.push(
        `${ineligible.length} item(s) ineligible and will not be silently skipped without disclosure.`,
      );
    }

    return {
      action: params.action,
      scopeLabel: `${targetIds.length} explicitly selected asset(s) in ${this.workspaceInfo.name}`,
      targetIds,
      eligibleIds,
      ineligible,
      warnings,
      canCommit: eligibleIds.length > 0,
    };
  }

  commitBulkOperation(params: {
    action: BulkPreflightResult['action'];
    tagValue?: string;
    collectionId?: ID;
    notesValue?: string;
  }): boolean {
    const preflight = this.preflightBulkOperation(params);
    if (!preflight.canCommit) return false;
    const ids = new Set(preflight.eligibleIds);
    this.pushUndo(`Bulk ${params.action} (${preflight.eligibleIds.length} assets)`);

    if (params.action === 'add-tag' && params.tagValue?.trim()) {
      const tag = params.tagValue.trim();
      this.dataset.assets = this.dataset.assets.map((a) =>
        ids.has(a.id)
          ? { ...a, tags: [...new Set([...a.tags, tag])], updatedAt: '2026-11-24T17:58:00Z' }
          : a,
      );
    } else if (params.action === 'remove-tag' && params.tagValue?.trim()) {
      const tag = params.tagValue.trim().toLowerCase();
      this.dataset.assets = this.dataset.assets.map((a) =>
        ids.has(a.id)
          ? {
              ...a,
              tags: a.tags.filter((t) => t.toLowerCase() !== tag),
              updatedAt: '2026-11-24T17:58:00Z',
            }
          : a,
      );
    } else if (params.action === 'add-collection' && params.collectionId) {
      const existingPairs = new Set(
        this.dataset.memberships.map((m) => `${m.collectionId}:${m.assetId}`),
      );
      const added = preflight.eligibleIds
        .filter((assetId) => !existingPairs.has(`${params.collectionId}:${assetId}`))
        .map((assetId) => ({
          id: `MEM-BLK-${++this.serial}`,
          collectionId: params.collectionId!,
          assetId,
          addedAt: '2026-11-24',
        }));
      this.dataset.memberships = [...this.dataset.memberships, ...added];
    } else if (params.action === 'remove-collection' && params.collectionId) {
      this.dataset.memberships = this.dataset.memberships.filter(
        (m) => !(m.collectionId === params.collectionId && ids.has(m.assetId)),
      );
    } else if (params.action === 'archive' || params.action === 'restore') {
      const next = params.action === 'archive' ? 'archived' : 'active';
      this.dataset.assets = this.dataset.assets.map((a) =>
        ids.has(a.id) ? { ...a, lifecycleState: next, updatedAt: '2026-11-24T17:58:00Z' } : a,
      );
    } else if (params.action === 'update-notes' && params.notesValue !== undefined) {
      const metaIds = new Set(
        this.workspaceAssets.filter((a) => ids.has(a.id)).map((a) => a.canonicalMetadataId),
      );
      this.dataset.metadata = this.dataset.metadata.map((m) =>
        metaIds.has(m.id) ? { ...m, notes: params.notesValue! } : m,
      );
    }

    this.logActivity(
      `Atomic bulk ${params.action} applied to ${preflight.eligibleIds.length} asset(s)`,
      'metadata',
    );
    this.notice = `Applied atomic bulk "${params.action}" to ${preflight.eligibleIds.length} asset(s). One Undo restores the entire batch.`;
    return true;
  }

  // --- Deterministic Step-Based Asset Operations Queue ---
  advanceOperation(opId: ID) {
    const op = this.dataset.operations.find(
      (o) => o.id === opId && o.workspaceId === this.workspaceId,
    );
    if (!op || !['draft', 'queued', 'running'].includes(op.state)) return;

    const nextStep = Math.min(op.totalSteps, op.stepIndex + 1);
    const done = nextStep >= op.totalSteps;
    const progress = Math.round((nextStep / op.totalSteps) * 100);
    const receiptId = done ? `OR-SIM-${++this.serial}` : op.receiptId;

    this.dataset.operations = this.dataset.operations.map((o) =>
      o.id === opId
        ? {
            ...o,
            stepIndex: nextStep,
            progress,
            state: done ? 'succeeded' : 'running',
            receiptId,
            payloadSummary: done
              ? `Completed simulated step ${nextStep}/${o.totalSteps} (no real OS I/O)`
              : `Simulated step ${nextStep}/${o.totalSteps}`,
          }
        : o,
    );

    if (done && receiptId) {
      this.dataset.operationReceipts = [
        {
          id: receiptId,
          operationId: op.id,
          workspaceId: this.workspaceId,
          kind: op.kind,
          targetIds: [...op.targetIds],
          outcome: 'succeeded',
          timestamp: '2026-11-24T17:59:00Z',
          simulated: true,
          summary: `Completed simulated operation "${op.label}" (attempt ${op.attempt}).`,
        },
        ...this.dataset.operationReceipts,
      ];
      this.logActivity(
        `Simulated operation succeeded: ${op.label}`,
        'operation',
        op.targetIds[0],
        true,
      );
      this.notice = `Simulated operation ${op.id} succeeded (receipt ${receiptId} recorded).`;
    }
  }

  cancelOperation(opId: ID) {
    const op = this.dataset.operations.find(
      (o) => o.id === opId && o.workspaceId === this.workspaceId,
    );
    if (!op || ['succeeded', 'cancelled'].includes(op.state)) return;
    const receiptId = `OR-CAN-${++this.serial}`;
    this.dataset.operations = this.dataset.operations.map((o) =>
      o.id === opId
        ? {
            ...o,
            state: 'cancelled',
            receiptId,
            payloadSummary: 'Cancelled locally — zero partial canonical records created.',
          }
        : o,
    );
    this.dataset.operationReceipts = [
      {
        id: receiptId,
        operationId: op.id,
        workspaceId: this.workspaceId,
        kind: op.kind,
        targetIds: [...op.targetIds],
        outcome: 'cancelled',
        timestamp: '2026-11-24T17:59:00Z',
        simulated: true,
        summary: `Cancelled "${op.label}" safely without partial canonical state.`,
      },
      ...this.dataset.operationReceipts,
    ];
    this.notice = `Cancelled simulated operation ${op.id}; no partial canonical records were created.`;
  }

  retryOperation(opId: ID) {
    const op = this.dataset.operations.find(
      (o) => o.id === opId && o.workspaceId === this.workspaceId,
    );
    if (!op || !['failed', 'cancelled'].includes(op.state)) return;
    // Retry mutates attempt counter on the SAME operation ID — never creates duplicate operations or assets!
    this.dataset.operations = this.dataset.operations.map((o) =>
      o.id === opId
        ? {
            ...o,
            state: 'queued',
            stepIndex: 0,
            progress: 0,
            attempt: o.attempt + 1,
            errorMessage: undefined,
            payloadSummary: `Retry attempt ${o.attempt + 1} queued (idempotent — no duplicate records).`,
          }
        : o,
    );
    this.notice = `Re-queued ${op.id} (attempt ${op.attempt + 1}) without creating duplicate records.`;
  }

  dismissOperation(opId: ID) {
    const op = this.dataset.operations.find((o) => o.id === opId);
    if (!op || !['succeeded', 'cancelled'].includes(op.state)) return;
    this.dataset.operations = this.dataset.operations.filter((o) => o.id !== opId);
    this.notice = `Dismissed ${op.id} from active queue; history receipt remains inspectable.`;
  }

  // --- Portability Manifest & Cross-Module Handoffs ---
  generatePortabilityManifest(
    projectId: ID,
    mode: 'originals-required' | 'proxy-only-preview',
  ): ProjectPortabilityManifest {
    return buildPortabilityManifest({
      workspaceId: this.workspaceId,
      projectId,
      mode,
      manifestRevision: `MAN-${this.workspaceId.toUpperCase()}-R${this.serial}`,
      dataset: this.dataset,
    });
  }

  openHandoffPreview(targetModule: DownstreamModule) {
    if (!this.selectedAsset || !this.activeVersion) return;
    const projectId =
      this.activeProjectId || this.rightsProjectId || this.workspaceProjects[0]?.id || 'default';
    this.handoffPreview = buildCrossModuleHandoff({
      id: `HO-LIB-${++this.serial}`,
      asset: this.selectedAsset,
      versionId: this.activeVersion.id,
      targetModule,
      projectId,
      dataset: this.dataset,
    });
    this.logActivity(
      `Prepared UI-only ${targetModule} handoff preview for ${this.selectedAsset.id} (${this.activeVersion.versionLabel})`,
      'operation',
      this.selectedAsset.id,
      true,
    );
  }

  syncSessionProjects(projects: ReadonlyArray<{ projectId: string; title: string }>) {
    if (!this.scopedSession) return;
    const existing = this.dataset.projects;
    const same =
      existing.length === projects.length &&
      existing.every(
        (p, idx) => p.id === projects[idx]?.projectId && p.name === projects[idx]?.title,
      );
    if (same) return;
    this.dataset.projects = projects.map((p, idx) => ({
      id: p.projectId,
      workspaceId: this.workspaceId,
      name: p.title,
      code: `PRJ-${String(idx + 1).padStart(2, '0')}`,
      intendedUse: 'editorial-documentary',
      platform: 'YouTube / Streaming',
      territory: 'Global',
      commercialUse: true,
    }));
    if (!this.dataset.projects.some((p) => p.id === this.rightsProjectId)) {
      this.rightsProjectId = this.dataset.projects[0]?.id ?? '';
    }
  }

  registerSessionAsset(input: {
    displayName: string;
    mediaType: 'video' | 'image' | 'audio' | 'graphics';
    projectId?: string;
    tags?: string[];
    description?: string;
    licenseStatus?: 'CLEARED_FOR_USE' | 'RESTRICTED' | 'UNKNOWN';
    licenseSummary?: string;
    originNote?: string;
    durationSec?: number;
    resolution?: string;
  }): { assetId: ID; assetVersionId: ID; versionLabel: string } | null {
    const trimmed = input.displayName.trim();
    if (!trimmed) return null;
    const storage = this.workspaceStorage[0];
    if (!storage) return null;

    const seq = ++this.serial;
    const prefix =
      input.mediaType === 'video'
        ? 'VID'
        : input.mediaType === 'image'
          ? 'IMG'
          : input.mediaType === 'audio'
            ? 'AUD'
            : 'GFX';
    const ext =
      input.mediaType === 'video'
        ? 'mp4'
        : input.mediaType === 'image'
          ? 'png'
          : input.mediaType === 'audio'
            ? 'wav'
            : 'svg';
    const assetId = `ASSET-${prefix}-S${seq}`;
    const versionId = `VER-S${seq}-v1`;
    const metaId = `META-S${seq}`;
    const fileId = `FI-S${seq}-v1`;
    const nowIso = '2026-12-22T00:10:00Z';
    const fingerprint =
      `sess${seq}${trimmed.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}00000000000000000000000000000000`.slice(
        0,
        64,
      );
    const safeFilename = `${trimmed.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || assetId}.${ext}`;
    const licenseStatus = input.licenseStatus ?? 'CLEARED_FOR_USE';

    this.dataset.assets = [
      {
        id: assetId,
        workspaceId: this.workspaceId,
        displayName: trimmed,
        mediaType: input.mediaType,
        currentVersionId: versionId,
        canonicalMetadataId: metaId,
        tags: [
          ...new Set(
            (input.tags ?? ['session', input.mediaType]).map((t) => t.trim()).filter(Boolean),
          ),
        ],
        lifecycleState: 'active',
        thumbnailPath:
          input.mediaType === 'image'
            ? '/images/reference-6.png'
            : input.mediaType === 'audio'
              ? '/images/reference-8.png'
              : '/images/reference-0.png',
        recentImport: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      ...this.dataset.assets,
    ];

    this.dataset.metadata = [
      {
        id: metaId,
        assetId,
        originalFilename: safeFilename,
        description:
          input.description?.trim() ||
          `Canonical session ${input.mediaType} asset registered in ${this.workspaceInfo.name}.`,
        notes: input.originNote?.trim() || 'Registered locally in session Library (frontend-only).',
        language: 'en-US',
        direction: 'ltr',
        customFields: {
          scope: this.workspaceId,
          ...(input.projectId ? { projectId: input.projectId } : {}),
        },
        technical: {
          containerFormat: ext.toUpperCase(),
          codec:
            input.mediaType === 'video'
              ? 'H.264 / ProRes Ref'
              : input.mediaType === 'audio'
                ? 'PCM 48kHz'
                : ext.toUpperCase(),
          resolution:
            input.resolution ??
            (input.mediaType === 'video' || input.mediaType === 'image' ? '3840×2160' : undefined),
          frameRate: input.mediaType === 'video' ? '24 fps' : undefined,
          durationSec:
            input.durationSec ??
            (input.mediaType === 'video' ? 45 : input.mediaType === 'audio' ? 30 : undefined),
        },
      },
      ...this.dataset.metadata,
    ];

    this.dataset.versions = [
      {
        id: versionId,
        assetId,
        versionLabel: 'v1',
        summary: 'Initial canonical session registration (v1).',
        createdAt: nowIso,
        contentFingerprint: fingerprint,
      },
      ...this.dataset.versions,
    ];

    this.dataset.fileInstances = [
      {
        id: fileId,
        owner: { kind: 'original', assetVersionId: versionId },
        storageLocationId: storage.id,
        relativePath: `session/${this.workspaceId}/${safeFilename}`,
        sizeBytes: input.mediaType === 'video' ? 180_000_000 : 12_000_000,
        sha256: fingerprint,
        availability: 'online',
        integrityState: 'verified',
        lastVerifiedAt: nowIso,
      },
      ...this.dataset.fileInstances,
    ];

    this.dataset.provenances = [
      {
        id: `PROV-S${seq}`,
        assetId,
        originKind: 'human-created',
        source: input.originNote?.trim() || 'Workspace Session Registration',
        creatorOrOwner: this.workspaceInfo.name,
        originalProvider: 'Local Workspace Registry',
        acquisitionMethod: 'direct-registration',
        acquisitionDate: '2026-12-22',
      },
      ...this.dataset.provenances,
    ];

    if (licenseStatus === 'CLEARED_FOR_USE') {
      this.dataset.licenses = [
        {
          id: `LIC-S${seq}`,
          assetId,
          provenanceSource: 'Workspace Rights Record',
          licenseType:
            input.licenseSummary?.trim() ||
            'Workspace Production Clearance (Commercial & Editorial)',
          allowedScopes: ['all', 'editorial-documentary'],
          allowedPlatforms: ['all'],
          allowedTerritories: ['global'],
          commercialAllowed: true,
          restrictions: [],
          validFrom: '2026-01-01',
          expiresAt: '2030-12-31',
          proofRef: `PROOF-S${seq}`,
        },
        ...this.dataset.licenses,
      ];
    } else if (licenseStatus === 'RESTRICTED') {
      this.dataset.licenses = [
        {
          id: `LIC-S${seq}`,
          assetId,
          provenanceSource: 'Archival Rights Record',
          licenseType:
            input.licenseSummary?.trim() || 'Restricted Archival Reference Only (Non-Commercial)',
          allowedScopes: ['internal-review'],
          allowedPlatforms: ['internal'],
          allowedTerritories: ['internal'],
          commercialAllowed: false,
          restrictions: [
            'Commercial production & external delivery prohibited until archival clearance is obtained.',
          ],
          validFrom: '2026-01-01',
          expiresAt: '2030-12-31',
          proofRef: `PROOF-RESTR-S${seq}`,
        },
        ...this.dataset.licenses,
      ];
    }

    if (input.projectId) {
      this.recordDownstreamUsage({
        assetId,
        projectId: input.projectId,
        module: 'Studio',
        entityId: `PROJ-${input.projectId}`,
        versionId,
        contextLabel: 'Registered for project production',
      });
    }

    this.selectedAssetId = assetId;
    this.selectedVersionId = versionId;
    this.logActivity(
      `Registered canonical asset "${trimmed}" (${assetId}@v1 · rights: ${licenseStatus})`,
      'version',
      assetId,
      true,
    );
    this.notice = `Registered "${trimmed}" (${assetId}@v1) in ${this.workspaceInfo.name}.`;
    return { assetId, assetVersionId: versionId, versionLabel: 'v1' };
  }

  revokeAssetRights(
    assetId: ID,
    mode: 'restrict' | 'clear-to-unknown' = 'restrict',
    reason = 'Clearance revoked in canonical Library rights record.',
  ): boolean {
    const asset = this.workspaceAssets.find((a) => a.id === assetId);
    if (!asset) return false;
    const withoutExisting = this.dataset.licenses.filter((l) => l.assetId !== assetId);
    if (mode === 'clear-to-unknown') {
      this.dataset.licenses = withoutExisting;
    } else {
      this.dataset.licenses = [
        {
          id: `LIC-REVOKED-${++this.serial}`,
          assetId,
          provenanceSource: 'Library Rights Revocation',
          licenseType: 'Revoked / Restricted Clearance (Blocked for Production)',
          allowedScopes: ['internal-audit-only'],
          allowedPlatforms: ['internal'],
          allowedTerritories: ['internal'],
          commercialAllowed: false,
          restrictions: [reason],
          validFrom: '2026-01-01',
          expiresAt: '2030-12-31',
          proofRef: `REV-${this.serial}`,
        },
        ...withoutExisting,
      ];
    }
    this.dataset.assets = this.dataset.assets.map((a) =>
      a.id === assetId ? { ...a, updatedAt: '2026-12-22T01:00:00Z' } : a,
    );
    this.logActivity(
      `Revoked clearance on ${asset.id} (${mode === 'clear-to-unknown' ? 'UNKNOWN' : 'RESTRICTED'}): ${reason}`,
      'rights',
      asset.id,
      true,
    );
    this.notice = `Rights revoked on "${asset.displayName}" (${mode === 'clear-to-unknown' ? 'UNKNOWN' : 'RESTRICTED'}). Downstream approvals and handoffs must re-verify.`;
    return true;
  }

  recordDownstreamUsage(input: {
    assetId: ID;
    projectId: ID;
    module: DownstreamModule;
    entityId: ID;
    versionId: ID;
    contextLabel?: string;
  }) {
    const exists = this.dataset.usages.some(
      (u) =>
        u.assetId === input.assetId &&
        u.workspaceId === this.workspaceId &&
        u.projectId === input.projectId &&
        u.module === input.module &&
        u.entityId === input.entityId &&
        u.versionBinding.kind === 'pinned' &&
        u.versionBinding.assetVersionId === input.versionId,
    );
    if (exists) return;
    this.dataset.usages = [
      ...this.dataset.usages,
      {
        id: `USG-S${++this.serial}`,
        assetId: input.assetId,
        workspaceId: this.workspaceId,
        projectId: input.projectId,
        module: input.module,
        entityId: input.entityId,
        versionBinding: { kind: 'pinned', assetVersionId: input.versionId },
        category: 'version-pinned',
        contextLabel: input.contextLabel ?? `${input.module} reference`,
      },
    ];
  }

  resetDemo() {
    this.dataset = createLibraryFixtures();
    this.workspaceId = 'climate-doc';
    this.clearFilters();
    this.viewMode = 'grid';
    this.sortBy = 'updated';
    this.density = 'comfortable';
    this.selectedIds = [];
    this.selectedAssetId = 'ASSET-VID-004827';
    this.selectedVersionId = 'VER-004827-v3';
    this.inspectorTab = 'overview';
    this.applyProjectRightsContext('proj-s01');
    this.handoffPreview = null;
    this.transferPlanPreview = null;
    this.undoStack = [];
    this.redoStack = [];
    this.notice = 'Library V7 fixtures restored to deterministic initial state.';
  }
}
