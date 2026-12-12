import type { MediaSearchHit, MediaWorkspaceDataset, SmartCollection } from './models.ts';
import { createDefaultFilters } from './filters.ts';
import { searchMedia } from './search.ts';
import { validateFilterAst, type ValidationResult } from './validators.ts';

export interface CollectionEvaluationResult {
  collection: SmartCollection;
  validation: ValidationResult;
  hits: MediaSearchHit[];
}

export interface SnapshotDiff {
  hasSnapshot: boolean;
  addedIds: string[];
  removedIds: string[];
  unchangedIds: string[];
}

/**
 * Evaluate a Smart Collection dynamically against current local fixture data.
 * Smart Collections store query definitions (never duplicate asset files).
 */
export function evaluateSmartCollection(
  collection: SmartCollection,
  dataset: MediaWorkspaceDataset,
): CollectionEvaluationResult {
  const validation = validateFilterAst(collection.filterAst);
  if (!validation.valid) {
    return { collection, validation, hits: [] };
  }
  const hits = searchMedia(
    dataset,
    collection.workspaceId,
    collection.queryText,
    createDefaultFilters(),
    'all',
    'relevance',
    collection.filterAst,
  );
  return { collection, validation, hits };
}

export function createCollectionSnapshot(
  collection: SmartCollection,
  liveHits: readonly MediaSearchHit[],
  revisionId: string,
  timestamp = new Date().toISOString(),
): SmartCollection {
  return {
    ...collection,
    snapshotRevisionId: revisionId,
    snapshotCreatedAt: timestamp,
    snapshotHitIds: liveHits.map((hit) => hit.id),
  };
}

export function compareSnapshotToLive(
  collection: SmartCollection,
  liveHits: readonly MediaSearchHit[],
): SnapshotDiff {
  if (!collection.snapshotHitIds || !collection.snapshotRevisionId) {
    return {
      hasSnapshot: false,
      addedIds: [],
      removedIds: [],
      unchangedIds: [],
    };
  }
  const snapshotSet = new Set(collection.snapshotHitIds);
  const liveIds = liveHits.map((h) => h.id);
  const liveSet = new Set(liveIds);

  return {
    hasSnapshot: true,
    addedIds: liveIds.filter((id) => !snapshotSet.has(id)),
    removedIds: collection.snapshotHitIds.filter((id) => !liveSet.has(id)),
    unchangedIds: liveIds.filter((id) => snapshotSet.has(id)),
  };
}
