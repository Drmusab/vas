import type {
  AssetIndexState,
  IndexFreshnessStatus,
  LibraryAssetFixture,
  SearchModality,
  SearchMode,
} from './models.ts';
import { VALID_MODALITIES } from './validators.ts';

export interface ModalityCoverageSummary {
  modality: SearchModality;
  indexedCount: number;
  applicableCount: number;
  coveragePct: number;
}

export interface IndexHealthSummary {
  totalAssets: number;
  indexedCount: number;
  upToDateCount: number;
  partialCount: number;
  staleCount: number;
  unindexedCount: number;
  errorCount: number;
  modalityCoverage: ModalityCoverageSummary[];
  hasIncompleteCoverage: boolean;
}

export interface EmptyDiagnosis {
  headline: string;
  detail: string;
  severity: 'info' | 'warning';
  reasons: string[];
}

export function applicableModalitiesForAsset(asset: LibraryAssetFixture): SearchModality[] {
  if (asset.mediaType === 'image') return ['visual', 'ocr', 'metadata'];
  if (asset.mediaType === 'audio') return ['transcript', 'audio', 'metadata'];
  return [...VALID_MODALITIES];
}

/**
 * Derive truthful index freshness from canonical Library asset revision vs indexed asset revision.
 */
export function checkIndexFreshness(
  asset: LibraryAssetFixture,
  state: AssetIndexState | undefined,
): IndexFreshnessStatus {
  if (!state) return 'unindexed';
  if (state.status === 'error') return 'error';
  if (state.status === 'unindexed' || !state.indexedAssetRevisionId) return 'unindexed';
  if (state.indexedAssetRevisionId !== asset.assetRevisionId) return 'stale-revision';
  const expected = applicableModalitiesForAsset(asset);
  const missing = expected.filter((m) => !state.indexedModalities.includes(m));
  if (missing.length > 0 || state.status === 'partial') return 'partial';
  return 'up-to-date';
}

export function summarizeIndexHealth(
  assets: readonly LibraryAssetFixture[],
  indexStates: readonly AssetIndexState[],
): IndexHealthSummary {
  const stateByAsset = new Map(indexStates.map((s) => [s.assetId, s]));
  let upToDateCount = 0;
  let partialCount = 0;
  let staleCount = 0;
  let unindexedCount = 0;
  let errorCount = 0;

  for (const asset of assets) {
    const status = checkIndexFreshness(asset, stateByAsset.get(asset.id));
    if (status === 'up-to-date') upToDateCount++;
    else if (status === 'partial') partialCount++;
    else if (status === 'stale-revision') staleCount++;
    else if (status === 'unindexed') unindexedCount++;
    else errorCount++;
  }

  const modalityCoverage: ModalityCoverageSummary[] = VALID_MODALITIES.map((modality) => {
    const applicable = assets.filter((asset) =>
      applicableModalitiesForAsset(asset).includes(modality),
    );
    const indexed = applicable.filter((asset) => {
      const state = stateByAsset.get(asset.id);
      if (!state) return false;
      const status = checkIndexFreshness(asset, state);
      if (status === 'unindexed' || status === 'error') return false;
      return state.indexedModalities.includes(modality);
    });
    const coveragePct =
      applicable.length === 0 ? 100 : Math.round((indexed.length / applicable.length) * 100);
    return {
      modality,
      indexedCount: indexed.length,
      applicableCount: applicable.length,
      coveragePct,
    };
  });

  const indexedCount = upToDateCount + partialCount + staleCount;
  const hasIncompleteCoverage =
    partialCount > 0 || staleCount > 0 || unindexedCount > 0 || errorCount > 0;

  return {
    totalAssets: assets.length,
    indexedCount,
    upToDateCount,
    partialCount,
    staleCount,
    unindexedCount,
    errorCount,
    modalityCoverage,
    hasIncompleteCoverage,
  };
}

/**
 * Empty Result Integrity (Section 12):
 * Never claims "No matching media exists" when the active workspace has unindexed, partial,
 * stale or errored assets, or missing coverage for the requested modality.
 */
export function diagnoseEmptyResults(
  health: IndexHealthSummary,
  query: string,
  searchMode: SearchMode,
  activeFilterCount: number,
): EmptyDiagnosis {
  if (health.totalAssets === 0) {
    return {
      headline: 'No fixture media in this workspace',
      detail: 'Select another workspace or reset demo fixtures to inspect sample media.',
      severity: 'info',
      reasons: ['Workspace contains zero local fixture assets.'],
    };
  }

  const reasons: string[] = [];
  if (health.unindexedCount > 0) {
    reasons.push(
      `${health.unindexedCount} asset(s) are unindexed and excluded from observation matching.`,
    );
  }
  if (health.staleCount > 0) {
    reasons.push(
      `${health.staleCount} asset(s) have stale index revisions (behind Library asset revision).`,
    );
  }
  if (health.partialCount > 0) {
    reasons.push(`${health.partialCount} asset(s) have partial modality coverage.`);
  }
  if (health.errorCount > 0) {
    reasons.push(`${health.errorCount} asset(s) have indexing errors.`);
  }
  if (VALID_MODALITIES.includes(searchMode as SearchModality)) {
    const modCov = health.modalityCoverage.find((m) => m.modality === searchMode);
    if (modCov && modCov.indexedCount < modCov.applicableCount) {
      reasons.push(
        `Modality "${searchMode}" covers ${modCov.indexedCount} of ${modCov.applicableCount} applicable assets.`,
      );
    }
  }

  if (reasons.length > 0) {
    return {
      headline: 'No matches found in currently indexed fixtures',
      detail: query.trim()
        ? `No indexed results matched "${query.trim()}", but index coverage is incomplete so unindexed or stale media cannot be ruled out.`
        : 'No indexed results matched the current filters, and index coverage is incomplete in this workspace.',
      severity: 'warning',
      reasons,
    };
  }

  return {
    headline: 'No matches within fully indexed fixtures',
    detail:
      activeFilterCount > 0
        ? 'All assets in this workspace are indexed. Try broadening your query or clearing active scope filters.'
        : 'All assets in this workspace are indexed, and none matched the current search terms.',
    severity: 'info',
    reasons: [`Checked ${health.totalAssets} fully indexed local fixture asset(s).`],
  };
}
