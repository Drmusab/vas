import { createMediaIntelligenceFixtures } from './fixtures';
import {
  compareSnapshotToLive,
  createCollectionSnapshot,
  evaluateSmartCollection,
} from './collections';
import { countActiveFilters, createDefaultFilters } from './filters';
import { buildHandoffPreview, eligibleHandoffTargets } from './handoffs';
import {
  applicableModalitiesForAsset,
  checkIndexFreshness,
  diagnoseEmptyResults,
  summarizeIndexHealth,
} from './indexHealth';
import type { LibraryStore } from '$lib/library/workspace.svelte';
import type {
  AssetIndexState,
  DiscoveryFilterState,
  DiscoveryHandoff,
  FilterGroup,
  HandoffTarget,
  IndexFreshnessStatus,
  LibraryAssetFixture,
  LibraryRightsRef,
  MediaDetailMode,
  MediaObservation,
  MediaType,
  MediaWorkspaceDataset,
  ObservationReviewStatus,
  RightsStatus,
  SearchMode,
  SmartCollection,
  SortKey,
} from './models';
import { getObservationsForAsset, resolveSearchHit, searchMedia } from './search';
import { buildAdvisorRecommendations, resolveMediaSkillAdapters } from './skills';
import { clampSeekMs, clampZoom, computeTrackLayouts, getContextWindow } from './temporal';
import { validateFilterAst } from './validators';

interface UndoSnapshot {
  dataset: MediaWorkspaceDataset;
  activeCollectionId: string;
  label: string;
}

export interface MediaIntelligenceStoreInit {
  dataset: MediaWorkspaceDataset;
  workspaceId: string;
  scoped?: boolean;
}

export class MediaIntelligenceStore {
  readonly scopedSession: boolean;
  dataset = $state<MediaWorkspaceDataset>(createMediaIntelligenceFixtures());
  workspaceId = $state('climate-doc');
  query = $state('');
  searchMode = $state<SearchMode>('all');
  filters = $state<DiscoveryFilterState>(createDefaultFilters());
  sortBy = $state<SortKey>('relevance');
  viewMode = $state<'list' | 'grid'>('list');

  selectedHitId = $state('');
  selectedHitIds = $state<string[]>([]);
  selectedObservationId = $state('');
  playheadMs = $state(850_000);
  timelineZoom = $state(1);
  contextSteps = $state(1);

  activeCollectionId = $state('');
  activeDetailMode = $state<MediaDetailMode>('transcript');
  detailOpen = $state(false);
  advisorOpen = $state(false);
  bottomDockOpen = $state(true);
  inspectorModalOpen = $state(false);
  scopesDrawerOpen = $state(false);
  handoffPreview = $state<DiscoveryHandoff | null>(null);
  handoffErrors = $state<string[]>([]);
  notice = $state('');

  undoStack = $state.raw<UndoSnapshot[]>([]);
  redoStack = $state.raw<UndoSnapshot[]>([]);
  private serial = 1;

  readonly skillAdapters = resolveMediaSkillAdapters();

  workspaceInfo = $derived(
    this.dataset.workspaces.find((w) => w.id === this.workspaceId) ?? this.dataset.workspaces[0],
  );

  workspaceAssets = $derived(
    this.dataset.assets.filter((asset) => asset.workspaceId === this.workspaceId),
  );

  workspaceIndexStates = $derived.by(() => {
    const ids = new Set(this.workspaceAssets.map((a) => a.id));
    return this.dataset.indexStates.filter((s) => ids.has(s.assetId));
  });

  workspaceCollections = $derived(
    this.dataset.collections.filter((col) => col.workspaceId === this.workspaceId),
  );

  activeCollection = $derived(
    this.workspaceCollections.find((c) => c.id === this.activeCollectionId),
  );

  effectiveQuery = $derived(this.activeCollection ? this.activeCollection.queryText : this.query);

  filteredHits = $derived.by(() => {
    const ast = this.activeCollection?.filterAst;
    return searchMedia(
      this.dataset,
      this.workspaceId,
      this.query,
      this.filters,
      this.searchMode,
      this.sortBy,
      ast,
    );
  });

  activeFilterCount = $derived(countActiveFilters(this.filters));

  selectedHit = $derived(
    this.filteredHits.find((hit) => hit.id === this.selectedHitId) ?? this.filteredHits[0],
  );

  selectedHitIndex = $derived(
    this.selectedHit ? this.filteredHits.findIndex((h) => h.id === this.selectedHit!.id) : -1,
  );

  resolvedSelection = $derived(resolveSearchHit(this.dataset, this.selectedHit));

  selectedAsset = $derived(this.resolvedSelection?.asset);

  selectedIndexState = $derived(
    this.selectedAsset
      ? this.dataset.indexStates.find((s) => s.assetId === this.selectedAsset!.id)
      : undefined,
  );

  selectedAssetFreshness = $derived(
    this.selectedAsset
      ? checkIndexFreshness(this.selectedAsset, this.selectedIndexState)
      : ('unindexed' as IndexFreshnessStatus),
  );

  selectedAssetObservations = $derived(
    this.selectedAsset ? getObservationsForAsset(this.dataset, this.selectedAsset.id) : [],
  );

  selectedHitObservations = $derived(this.resolvedSelection?.observations ?? []);

  selectedObservation = $derived(
    this.selectedAssetObservations.find((o) => o.id === this.selectedObservationId) ??
      this.selectedHitObservations[0] ??
      this.selectedAssetObservations[0],
  );

  spineTracks = $derived(
    this.selectedAsset
      ? computeTrackLayouts(
          this.dataset.observations,
          this.selectedAsset.id,
          this.selectedAsset.durationMs,
        )
      : [],
  );

  metadataObservations = $derived(
    this.selectedAssetObservations.filter((o) => o.modality === 'metadata'),
  );

  contextWindow = $derived(
    getContextWindow(
      this.selectedAsset,
      this.dataset.transcripts,
      this.dataset.observations,
      this.selectedObservation?.target ?? this.selectedHit?.target,
      this.contextSteps,
    ),
  );

  indexHealth = $derived(summarizeIndexHealth(this.workspaceAssets, this.workspaceIndexStates));

  emptyDiagnosis = $derived(
    diagnoseEmptyResults(
      this.indexHealth,
      this.query,
      this.searchMode,
      this.activeFilterCount + (this.activeCollection ? 1 : 0),
    ),
  );

  collectionEvaluations = $derived(
    this.workspaceCollections.map((collection) =>
      evaluateSmartCollection(collection, this.dataset),
    ),
  );

  activeCollectionDiff = $derived.by(() => {
    if (!this.activeCollection) return null;
    const evaluation = this.collectionEvaluations.find(
      (e) => e.collection.id === this.activeCollection!.id,
    );
    return compareSnapshotToLive(this.activeCollection, evaluation?.hits ?? []);
  });

  eligibleTargets = $derived(eligibleHandoffTargets(this.selectedAsset, this.selectedHit));

  advisorRecommendations = $derived(
    buildAdvisorRecommendations(this.selectedAsset, this.selectedHit, this.indexHealth, this.query),
  );

  workspaceActivity = $derived(
    this.dataset.activity.filter((a) => a.workspaceId === this.workspaceId).slice(0, 8),
  );

  availableProjects = $derived(
    [...new Map(this.workspaceAssets.map((a) => [a.projectId, a.projectLabel])).entries()].map(
      ([id, label]) => ({ id, label }),
    ),
  );

  availableSeasons = $derived([...new Set(this.workspaceAssets.map((a) => a.seasonLabel))]);

  availableLanguages = $derived([...new Set(this.workspaceAssets.map((a) => a.language))]);

  selectedAssetTranscripts = $derived(
    this.selectedAsset
      ? this.dataset.transcripts
          .filter((t) => t.assetId === this.selectedAsset!.id)
          .toSorted((a, b) => a.startMs - b.startMs)
      : [],
  );

  selectedAssetSpeakers = $derived(
    this.selectedAsset ? (this.dataset.speakers[this.selectedAsset.id] ?? []) : [],
  );

  selectedAssetTranslations = $derived.by(() => {
    const segIds = new Set(this.selectedAssetTranscripts.map((t) => t.id));
    return this.dataset.translations.filter((x) => segIds.has(x.sourceSegmentId));
  });

  selectedAssetCaptions = $derived(
    this.selectedAsset
      ? this.dataset.captions
          .filter((c) => c.assetId === this.selectedAsset!.id)
          .toSorted((a, b) => a.startMs - b.startMs)
      : [],
  );

  selectedAssetSummary = $derived(
    this.selectedAsset
      ? this.dataset.summaries.find((s) => s.assetId === this.selectedAsset!.id)
      : undefined,
  );

  selectedAssetOverlays = $derived(
    this.selectedAsset
      ? this.dataset.overlays.filter((o) => o.assetId === this.selectedAsset!.id)
      : [],
  );

  canUndo = $derived(this.undoStack.length > 0);
  canRedo = $derived(this.redoStack.length > 0);

  constructor(init?: MediaIntelligenceStoreInit) {
    this.scopedSession = Boolean(init?.scoped);
    if (init) {
      this.dataset = init.dataset;
      this.workspaceId = init.workspaceId;
    }
    const first = this.filteredHits[0];
    if (first) {
      this.selectHit(first.id);
    }
  }

  /**
   * Read-only synchronization from canonical LibraryStore (never mutates Library or grants clearance).
   * Newly registered Library assets are indexed at their current version; when an already-indexed
   * Library asset advances its version (v1 -> v2), its index state transitions to 'stale-revision'.
   */
  syncFromLibrary(library: LibraryStore) {
    if (!this.scopedSession || library.workspaceId !== this.workspaceId) return;
    const enriched = library.enrichedWorkspaceAssets;
    const projectMap = new Map(library.workspaceProjects.map((p) => [p.id, p.name]));

    const nextAssets: LibraryAssetFixture[] = [];
    const nextRights: LibraryRightsRef[] = [];
    const nextIndexStates: AssetIndexState[] = [];
    const nextObservations: MediaObservation[] = [...this.dataset.observations];
    let changed = false;

    const existingAssetsById = new Map(this.dataset.assets.map((a) => [a.id, a]));
    const existingIndexByAsset = new Map(this.dataset.indexStates.map((s) => [s.assetId, s]));
    const existingRightsByAsset = new Map(this.dataset.rights.map((r) => [r.assetId, r]));

    for (const item of enriched) {
      const { asset, metadata, currentVersion, rights } = item;
      const versionLabel = currentVersion?.versionLabel ?? asset.currentVersionId;
      const revToken = `${asset.currentVersionId} (${versionLabel})`;
      const mappedMediaType: MediaType =
        asset.mediaType === 'video' || asset.mediaType === 'audio' || asset.mediaType === 'image'
          ? asset.mediaType
          : 'other';
      const mappedRightsStatus: RightsStatus =
        rights.status === 'CLEARED_FOR_USE'
          ? 'use-allowed'
          : rights.status === 'RESTRICTED' || rights.status === 'EXPIRED'
            ? 'restricted'
            : rights.status === 'DOCUMENTED'
              ? 'permission-pending'
              : 'unknown';
      const rightsId = `RGT-SYNC-${asset.id}`;
      const projectId =
        metadata?.customFields.projectId || library.workspaceProjects[0]?.id || 'workspace';
      const projectLabel = projectMap.get(projectId) ?? this.workspaceInfo.name;

      const projected: LibraryAssetFixture = {
        id: asset.id,
        assetRevisionId: revToken,
        workspaceId: this.workspaceId,
        workspaceName: this.workspaceInfo.name,
        projectId,
        projectLabel,
        seasonLabel: 'Session Library',
        title: asset.displayName,
        sourceReference: `library://${this.workspaceId}/${asset.id}@${asset.currentVersionId}`,
        mediaType: mappedMediaType,
        sourceState: 'original',
        thumbnailPath: asset.thumbnailPath ?? '/images/reference-0.png',
        dimensions: metadata?.technical.resolution,
        frameRate: metadata?.technical.frameRate,
        durationMs: metadata?.technical.durationSec ? metadata.technical.durationSec * 1000 : null,
        language: metadata?.language ?? 'en-US',
        tags: [...asset.tags],
        description: metadata?.description ?? asset.displayName,
        rightsRefId: rightsId,
        metadataNotes: metadata?.notes,
      };
      nextAssets.push(projected);

      const projectedRights: LibraryRightsRef = {
        id: rightsId,
        assetId: asset.id,
        workspaceId: this.workspaceId,
        status: mappedRightsStatus,
        summary: rights.reasons[0] ?? `Library contextual status: ${rights.status}`,
        policyNote:
          'Read-only projection from canonical Library rights; Media Intelligence never grants clearance.',
      };
      nextRights.push(projectedRights);

      const prevAsset = existingAssetsById.get(asset.id);
      const prevRights = existingRightsByAsset.get(asset.id);
      if (
        !prevAsset ||
        prevAsset.assetRevisionId !== projected.assetRevisionId ||
        prevAsset.title !== projected.title ||
        prevAsset.description !== projected.description ||
        prevAsset.tags.join('|') !== projected.tags.join('|') ||
        prevRights?.status !== projectedRights.status
      ) {
        changed = true;
      }

      const prevIdx = existingIndexByAsset.get(asset.id);
      if (!prevIdx) {
        const idxRev = `IDX-S-${asset.id}-r1`;
        const modalities = applicableModalitiesForAsset(projected);
        nextIndexStates.push({
          assetId: asset.id,
          assetRevisionId: revToken,
          indexedAssetRevisionId: revToken,
          indexRevisionId: idxRev,
          status: 'up-to-date',
          indexedModalities: modalities,
          lastCheckedLabel: `Indexed from Library @ ${versionLabel} (local session)`,
        });
        const target =
          projected.mediaType === 'image' || !projected.durationMs
            ? ({
                kind: 'asset',
                workspaceId: this.workspaceId,
                assetId: asset.id,
                assetRevisionId: revToken,
              } as const)
            : ({
                kind: 'segment',
                segment: {
                  workspaceId: this.workspaceId,
                  assetId: asset.id,
                  assetRevisionId: revToken,
                  startMs: 0,
                  endMs: Math.min(15_000, projected.durationMs),
                },
              } as const);
        nextObservations.push({
          id: `OBS-SYNC-${asset.id}-meta`,
          target,
          modality: 'metadata',
          label: `${asset.displayName} (${versionLabel})`,
          description: projected.description,
          matchedSnippet: `${asset.displayName} · ${projected.tags.join(', ')}`,
          searchTerms: [
            asset.displayName.toLowerCase(),
            asset.id.toLowerCase(),
            ...projected.tags.map((t) => t.toLowerCase()),
          ],
          analyzerId: 'library-metadata-projector',
          analyzerVersion: '1.0-session',
          indexRevisionId: idxRev,
          reviewStatus: 'machine-generated',
          demoSignalWeight: 0.88,
        });
        changed = true;
      } else if (prevIdx.indexedAssetRevisionId && prevIdx.indexedAssetRevisionId !== revToken) {
        if (prevIdx.assetRevisionId !== revToken || prevIdx.status !== 'stale-revision') {
          changed = true;
        }
        nextIndexStates.push({
          ...prevIdx,
          assetRevisionId: revToken,
          status: 'stale-revision',
          lastCheckedLabel: `Library advanced to ${versionLabel}; index pinned to ${prevIdx.indexedAssetRevisionId}`,
        });
      } else {
        nextIndexStates.push(prevIdx);
      }
    }

    const activeIds = new Set(nextAssets.map((a) => a.id));
    if (this.dataset.assets.length !== nextAssets.length) changed = true;

    if (!changed) return;

    this.dataset.assets = nextAssets;
    this.dataset.rights = nextRights;
    this.dataset.indexStates = nextIndexStates;
    this.dataset.observations = nextObservations.filter((obs) => {
      const aid = obs.target.kind === 'asset' ? obs.target.assetId : obs.target.segment.assetId;
      return activeIds.has(aid);
    });
    this.syncSelectionAfterFilter();
  }

  private pushUndo(label: string) {
    this.undoStack = [
      ...this.undoStack.slice(-24),
      {
        dataset: structuredClone($state.snapshot(this.dataset)),
        activeCollectionId: this.activeCollectionId,
        label,
      },
    ];
    this.redoStack = [];
  }

  private recordActivity(label: string, delta: string) {
    this.dataset.activity = [
      {
        id: `ACT-${++this.serial}`,
        workspaceId: this.workspaceId,
        label,
        delta,
        timestamp: 'Just now (local)',
      },
      ...this.dataset.activity,
    ];
  }

  undo() {
    const prev = this.undoStack.at(-1);
    if (!prev) return;
    this.redoStack = [
      ...this.redoStack,
      {
        dataset: structuredClone($state.snapshot(this.dataset)),
        activeCollectionId: this.activeCollectionId,
        label: prev.label,
      },
    ];
    this.undoStack = this.undoStack.slice(0, -1);
    this.dataset = prev.dataset;
    this.activeCollectionId = prev.activeCollectionId;
    this.notice = `Undid: ${prev.label}`;
  }

  redo() {
    const next = this.redoStack.at(-1);
    if (!next) return;
    this.undoStack = [
      ...this.undoStack,
      {
        dataset: structuredClone($state.snapshot(this.dataset)),
        activeCollectionId: this.activeCollectionId,
        label: next.label,
      },
    ];
    this.redoStack = this.redoStack.slice(0, -1);
    this.dataset = next.dataset;
    this.activeCollectionId = next.activeCollectionId;
    this.notice = `Redid: ${next.label}`;
  }

  switchWorkspace(id: string) {
    if (!this.dataset.workspaces.some((w) => w.id === id)) return;
    this.workspaceId = id;
    this.filters = createDefaultFilters();
    this.activeCollectionId = '';
    this.selectedHitIds = [];
    this.handoffPreview = null;
    this.contextSteps = 1;
    this.timelineZoom = 1;
    const first = this.filteredHits[0];
    if (first) this.selectHit(first.id);
    else {
      this.selectedHitId = '';
      this.selectedObservationId = '';
      this.playheadMs = 0;
    }
    this.notice = `Switched to workspace: ${this.workspaceInfo.name}`;
  }

  setQuery(value: string) {
    this.query = value;
    this.syncSelectionAfterFilter();
  }

  setSearchMode(mode: SearchMode) {
    this.searchMode = mode;
    this.syncSelectionAfterFilter();
  }

  toggleMediaType(type: MediaType) {
    const list = this.filters.mediaTypes;
    this.filters = {
      ...this.filters,
      mediaTypes: list.includes(type) ? list.filter((t) => t !== type) : [...list, type],
    };
    this.syncSelectionAfterFilter();
  }

  toggleRightsStatus(status: RightsStatus) {
    const list = this.filters.rightsStatuses;
    this.filters = {
      ...this.filters,
      rightsStatuses: list.includes(status) ? list.filter((s) => s !== status) : [...list, status],
    };
    this.syncSelectionAfterFilter();
  }

  toggleFreshnessStatus(status: IndexFreshnessStatus) {
    const list = this.filters.freshnessStatuses;
    this.filters = {
      ...this.filters,
      freshnessStatuses: list.includes(status)
        ? list.filter((s) => s !== status)
        : [...list, status],
    };
    this.syncSelectionAfterFilter();
  }

  toggleReviewStatus(status: ObservationReviewStatus) {
    const list = this.filters.reviewStatuses;
    this.filters = {
      ...this.filters,
      reviewStatuses: list.includes(status) ? list.filter((s) => s !== status) : [...list, status],
    };
    this.syncSelectionAfterFilter();
  }

  clearAllFilters() {
    this.filters = createDefaultFilters();
    this.activeCollectionId = '';
    this.searchMode = 'all';
    this.syncSelectionAfterFilter();
    this.notice = 'Cleared active scope filters and Smart Collection.';
  }

  private syncSelectionAfterFilter() {
    const hits = this.filteredHits;
    if (hits.length === 0) {
      this.selectedHitId = '';
      this.selectedObservationId = '';
      return;
    }
    if (!hits.some((h) => h.id === this.selectedHitId)) {
      this.selectHit(hits[0].id);
    }
  }

  selectHit(hitId: string) {
    const hit = this.filteredHits.find((h) => h.id === hitId);
    if (!hit) return;
    this.selectedHitId = hit.id;
    this.selectedObservationId = hit.matchedObservationIds[0] ?? '';
    this.contextSteps = 1;
    if (hit.target.kind === 'segment') {
      const { segment } = hit.target;
      const asset = this.dataset.assets.find((a) => a.id === segment.assetId);
      this.playheadMs = clampSeekMs(segment.startMs, asset?.durationMs);
    } else {
      this.playheadMs = 0;
    }
  }

  toggleHitMultiSelect(hitId: string) {
    this.selectedHitIds = this.selectedHitIds.includes(hitId)
      ? this.selectedHitIds.filter((id) => id !== hitId)
      : [...this.selectedHitIds, hitId];
  }

  stepResult(delta: -1 | 1) {
    if (this.filteredHits.length === 0) return;
    const idx = this.selectedHitIndex < 0 ? 0 : this.selectedHitIndex;
    const nextIdx = (idx + delta + this.filteredHits.length) % this.filteredHits.length;
    this.selectHit(this.filteredHits[nextIdx].id);
  }

  selectObservation(obsId: string) {
    const obs = this.dataset.observations.find((o) => o.id === obsId);
    if (!obs) return;
    this.selectedObservationId = obs.id;
    if (obs.target.kind === 'segment') {
      const { segment } = obs.target;
      const asset = this.dataset.assets.find((a) => a.id === segment.assetId);
      this.playheadMs = clampSeekMs(segment.startMs, asset?.durationMs);
    }
  }

  seekPlayhead(ms: number) {
    this.playheadMs = clampSeekMs(ms, this.selectedAsset?.durationMs);
  }

  setTimelineZoom(zoom: number) {
    this.timelineZoom = clampZoom(zoom);
  }

  fitTimeline() {
    this.timelineZoom = 1;
  }

  expandContext() {
    this.contextSteps = Math.min(3, this.contextSteps + 1);
  }

  stepObservation(delta: -1 | 1) {
    const list = this.selectedAssetObservations;
    if (list.length === 0) return;
    const currentIdx = list.findIndex((o) => o.id === this.selectedObservation?.id);
    const nextIdx = ((currentIdx < 0 ? 0 : currentIdx) + delta + list.length) % list.length;
    this.selectObservation(list[nextIdx].id);
  }

  setObservationReviewStatus(obsId: string, status: ObservationReviewStatus) {
    const obs = this.dataset.observations.find((o) => o.id === obsId);
    if (!obs || obs.reviewStatus === status) return;
    this.pushUndo(`Mark observation ${obsId} as ${status}`);
    this.dataset.observations = this.dataset.observations.map((item) =>
      item.id === obsId ? { ...item, reviewStatus: status } : item,
    );
    this.recordActivity(`Reviewed ${obs.label} (${status})`, obsId);
    this.notice = `Observation ${obsId} updated to ${status} (local session only).`;
  }

  // --- Smart Collections ---
  selectCollection(collectionId: string) {
    if (this.activeCollectionId === collectionId) {
      this.activeCollectionId = '';
      this.query = '';
      this.syncSelectionAfterFilter();
      return;
    }
    const col = this.workspaceCollections.find((c) => c.id === collectionId);
    if (!col) return;
    this.activeCollectionId = col.id;
    this.query = col.queryText;
    this.syncSelectionAfterFilter();
    this.notice = `Applied Smart Collection: ${col.name}`;
  }

  createCollection(name: string, queryText: string, filterAst: FilterGroup): string | null {
    const trimmed = name.trim();
    if (!trimmed) {
      this.notice = 'Collection name cannot be empty.';
      return null;
    }
    const validation = validateFilterAst(filterAst);
    if (!validation.valid) {
      this.notice = `Invalid filter rules: ${validation.errors[0]}`;
      return null;
    }
    this.pushUndo(`Create Smart Collection "${trimmed}"`);
    const created: SmartCollection = {
      id: `COL-LOCAL-${++this.serial}`,
      workspaceId: this.workspaceId,
      name: trimmed,
      description: 'User-defined local query collection (no assets duplicated).',
      queryText: queryText.trim(),
      querySchemaVersion: '1.0',
      filterAst: structuredClone($state.snapshot(filterAst)),
    };
    this.dataset.collections = [created, ...this.dataset.collections];
    this.activeCollectionId = created.id;
    this.query = created.queryText;
    this.recordActivity(`Created collection: ${trimmed}`, 'query');
    this.syncSelectionAfterFilter();
    this.notice = `Created Smart Collection "${trimmed}".`;
    return created.id;
  }

  renameCollection(collectionId: string, nextName: string) {
    const trimmed = nextName.trim();
    const existing = this.dataset.collections.find((c) => c.id === collectionId);
    if (!existing || !trimmed || existing.name === trimmed) return;
    this.pushUndo(`Rename collection "${existing.name}"`);
    this.dataset.collections = this.dataset.collections.map((c) =>
      c.id === collectionId ? { ...c, name: trimmed } : c,
    );
    this.recordActivity(`Renamed collection to ${trimmed}`, 'rename');
    this.notice = `Renamed Smart Collection to "${trimmed}".`;
  }

  updateCollectionQuery(collectionId: string, queryText: string, filterAst: FilterGroup): boolean {
    const existing = this.dataset.collections.find((c) => c.id === collectionId);
    if (!existing) return false;
    const validation = validateFilterAst(filterAst);
    if (!validation.valid) {
      this.notice = `Invalid filter AST: ${validation.errors[0]}`;
      return false;
    }
    this.pushUndo(`Update rules for "${existing.name}"`);
    this.dataset.collections = this.dataset.collections.map((c) =>
      c.id === collectionId
        ? {
            ...c,
            queryText: queryText.trim(),
            filterAst: structuredClone($state.snapshot(filterAst)),
          }
        : c,
    );
    if (this.activeCollectionId === collectionId) {
      this.query = queryText.trim();
    }
    this.recordActivity(`Updated query rules for ${existing.name}`, 'rules');
    this.syncSelectionAfterFilter();
    this.notice = `Updated query definition for "${existing.name}".`;
    return true;
  }

  deleteCollection(collectionId: string) {
    const existing = this.dataset.collections.find((c) => c.id === collectionId);
    if (!existing) return;
    this.pushUndo(`Delete collection "${existing.name}"`);
    this.dataset.collections = this.dataset.collections.filter((c) => c.id !== collectionId);
    if (this.activeCollectionId === collectionId) {
      this.activeCollectionId = '';
      this.query = '';
    }
    this.recordActivity(`Removed collection ${existing.name}`, '-1');
    this.syncSelectionAfterFilter();
    this.notice = `Deleted Smart Collection "${existing.name}".`;
  }

  saveCollectionSnapshot(collectionId: string) {
    const col = this.dataset.collections.find((c) => c.id === collectionId);
    if (!col) return;
    const evaluation = evaluateSmartCollection(col, this.dataset);
    if (!evaluation.validation.valid) {
      this.notice = 'Cannot snapshot a collection with invalid filter rules.';
      return;
    }
    this.pushUndo(`Save snapshot for "${col.name}"`);
    const snap = createCollectionSnapshot(col, evaluation.hits, `snap-${++this.serial}`);
    this.dataset.collections = this.dataset.collections.map((c) =>
      c.id === collectionId ? snap : c,
    );
    this.recordActivity(`Saved snapshot on ${col.name}`, `${evaluation.hits.length} refs`);
    this.notice = `Saved point-in-time snapshot (${evaluation.hits.length} hit references) on "${col.name}".`;
  }

  // --- Simulated Local Index Repair ---
  simulateLocalIndexRepair(assetId: string) {
    const asset = this.dataset.assets.find((a) => a.id === assetId);
    if (!asset) return;
    this.pushUndo(`Simulated local index sync for ${asset.title}`);
    const modalities = applicableModalitiesForAsset(asset);
    const nextRev = `IDX-SIM-${asset.id}-r${++this.serial}`;
    const existing = this.dataset.indexStates.find((s) => s.assetId === assetId);
    const updatedState = {
      assetId: asset.id,
      assetRevisionId: asset.assetRevisionId,
      indexedAssetRevisionId: asset.assetRevisionId,
      indexRevisionId: nextRev,
      status: 'up-to-date' as const,
      indexedModalities: modalities,
      lastCheckedLabel: `Simulated local sync @ ${asset.assetRevisionId} (demo only)`,
    };
    this.dataset.indexStates = existing
      ? this.dataset.indexStates.map((s) => (s.assetId === assetId ? updatedState : s))
      : [...this.dataset.indexStates, updatedState];

    // Add a truthful simulated observation if the asset had zero observations before
    if (getObservationsForAsset(this.dataset, asset.id).length === 0) {
      this.dataset.observations = [
        ...this.dataset.observations,
        {
          id: `OBS-SIM-${++this.serial}`,
          target:
            asset.mediaType === 'image' || !asset.durationMs
              ? {
                  kind: 'asset',
                  workspaceId: asset.workspaceId,
                  assetId: asset.id,
                  assetRevisionId: asset.assetRevisionId,
                }
              : {
                  kind: 'segment',
                  segment: {
                    workspaceId: asset.workspaceId,
                    assetId: asset.id,
                    assetRevisionId: asset.assetRevisionId,
                    startMs: 0,
                    endMs: Math.min(15_000, asset.durationMs),
                  },
                },
          modality: asset.mediaType === 'audio' ? 'audio' : 'ocr',
          label: 'Simulated local observation',
          description:
            'Generated locally by simulated index repair; no real ASR/OCR/vision model executed.',
          matchedSnippet: `Simulated demo index entry for ${asset.title} (${asset.assetRevisionId})`,
          searchTerms: asset.tags.map((t) => t.toLowerCase()),
          analyzerId: 'demo-local-simulator',
          analyzerVersion: 'sim-0.1',
          indexRevisionId: nextRev,
          reviewStatus: 'machine-generated',
          demoSignalWeight: 0.72,
        },
      ];
    }

    this.recordActivity(`Simulated local index refresh: ${asset.title}`, asset.assetRevisionId);
    this.notice = `Simulated Index Status updated for ${asset.title} (${asset.assetRevisionId}). No real indexing ran.`;
  }

  // --- Media Detail: Local non-destructive Text Edit overlay ---
  saveTextEditOverlay(segmentId: string, proposedText: string, note: string) {
    const segment = this.dataset.transcripts.find((t) => t.id === segmentId);
    if (!segment || !proposedText.trim()) return;
    this.pushUndo(`Save local correction overlay for ${segmentId}`);
    const existing = this.dataset.overlays.find((o) => o.segmentId === segmentId);
    const entry = {
      id: existing?.id ?? `OVL-${++this.serial}`,
      segmentId,
      assetId: segment.assetId,
      proposedText: proposedText.trim(),
      note:
        note.trim() ||
        'Local correction overlay (original media & canonical transcript unchanged).',
      updatedAt: 'Local session',
      status: 'proposal-preview' as const,
    };
    this.dataset.overlays = existing
      ? this.dataset.overlays.map((o) => (o.segmentId === segmentId ? entry : o))
      : [...this.dataset.overlays, entry];
    this.recordActivity(`Saved text correction overlay on ${segmentId}`, 'overlay');
    this.notice =
      'Saved local correction overlay. Canonical Transcript & Library media remain untouched.';
  }

  // --- Non-destructive Discovery-to-Production Handoff Preview ---
  openHandoffPreview(targetModule: HandoffTarget, contextNote = '') {
    if (!this.selectedAsset || !this.selectedHit) return;
    const result = buildHandoffPreview({
      id: `HO-MI-${++this.serial}`,
      targetModule,
      hit: this.selectedHit,
      asset: this.selectedAsset,
      contextNote,
      dataset: this.dataset,
    });
    this.handoffPreview = result.handoff;
    this.handoffErrors = result.errors;
    this.recordActivity(`Prepared ${targetModule} handoff preview`, 'preview');
  }

  markHandoffReviewed() {
    if (!this.handoffPreview) return;
    this.handoffPreview = { ...this.handoffPreview, status: 'reviewed' };
    this.notice = 'Handoff preview marked reviewed locally (Handoff Preview — Not Dispatched).';
  }

  closeHandoffPreview() {
    this.handoffPreview = null;
    this.handoffErrors = [];
  }

  openMediaDetail(mode: MediaDetailMode = 'transcript') {
    this.activeDetailMode = mode;
    this.detailOpen = true;
  }

  resetDemo() {
    this.dataset = createMediaIntelligenceFixtures();
    this.workspaceId = 'climate-doc';
    this.query = '';
    this.searchMode = 'all';
    this.filters = createDefaultFilters();
    this.sortBy = 'relevance';
    this.viewMode = 'list';
    this.activeCollectionId = '';
    this.selectedHitIds = [];
    this.timelineZoom = 1;
    this.contextSteps = 1;
    this.handoffPreview = null;
    this.handoffErrors = [];
    this.detailOpen = false;
    this.undoStack = [];
    this.redoStack = [];
    const first = this.filteredHits[0];
    if (first) this.selectHit(first.id);
    this.notice = 'Demo fixtures restored to initial deterministic state.';
  }
}
