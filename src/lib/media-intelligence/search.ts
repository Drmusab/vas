import type {
  DiscoveryFilterState,
  FilterGroup,
  LibraryAssetFixture,
  LibraryRightsRef,
  MediaObservation,
  MediaSearchHit,
  MediaWorkspaceDataset,
  SearchModality,
  SearchMode,
  SortKey,
} from './models.ts';
import { createDefaultFilters, filterMediaResults } from './filters.ts';
import { checkIndexFreshness } from './indexHealth.ts';
import { formatTimeRange } from './temporal.ts';
import { VALID_MODALITIES } from './validators.ts';

const FRESHNESS_ORDER = {
  'up-to-date': 0,
  partial: 1,
  'stale-revision': 2,
  unindexed: 3,
  error: 4,
} as const;

export function normalizeQuery(input: string): string {
  return input.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function tokenizeQuery(input: string): string[] {
  const norm = normalizeQuery(input);
  if (!norm) return [];
  return [...new Set(norm.split(/[\s,.;:/\-_]+/).filter((t) => t.length > 0))];
}

function resolveRights(
  asset: LibraryAssetFixture,
  rightsById: Map<string, LibraryRightsRef>,
): {
  rightsStateRef?: string;
  rightsStatus: MediaSearchHit['rightsStatus'];
  rightsSummary: string;
} {
  if (!asset.rightsRefId) {
    return {
      rightsStatus: 'unknown',
      rightsSummary: 'Unknown — no Library rights record linked',
    };
  }
  const ref = rightsById.get(asset.rightsRefId);
  if (!ref || ref.workspaceId !== asset.workspaceId || ref.assetId !== asset.id) {
    return {
      rightsStateRef: asset.rightsRefId,
      rightsStatus: 'unknown',
      rightsSummary: 'Unknown — Library rights reference unresolved',
    };
  }
  return {
    rightsStateRef: ref.id,
    rightsStatus: ref.status,
    rightsSummary: ref.summary,
  };
}

export function getObservationsForAsset(
  dataset: MediaWorkspaceDataset,
  assetId: string,
): MediaObservation[] {
  return dataset.observations.filter((obs) => {
    const id = obs.target.kind === 'asset' ? obs.target.assetId : obs.target.segment.assetId;
    return id === assetId;
  });
}

function scoreTextMatch(
  text: string,
  normQuery: string,
  tokens: string[],
  exactWeight: number,
  tokenWeight: number,
): number {
  if (!normQuery || !text) return 0;
  const hay = text.toLowerCase();
  let score = 0;
  if (hay.includes(normQuery)) score += exactWeight;
  let matchedTokens = 0;
  for (const token of tokens) {
    if (hay.includes(token)) matchedTokens++;
  }
  if (tokens.length > 0 && matchedTokens > 0) {
    score += Math.round((matchedTokens / tokens.length) * tokenWeight);
  }
  return score;
}

function scoreObservation(obs: MediaObservation, normQuery: string, tokens: string[]): number {
  if (!normQuery) {
    return Math.round((obs.demoSignalWeight ?? 0.7) * 50);
  }
  const modalityBase =
    obs.modality === 'transcript'
      ? 42
      : obs.modality === 'ocr'
        ? 38
        : obs.modality === 'visual'
          ? 34
          : obs.modality === 'audio'
            ? 30
            : 26;
  const snippetScore = scoreTextMatch(
    obs.matchedSnippet ?? '',
    normQuery,
    tokens,
    modalityBase,
    Math.round(modalityBase * 0.7),
  );
  const labelScore = scoreTextMatch(
    `${obs.label} ${obs.description} ${(obs.searchTerms ?? []).join(' ')}`,
    normQuery,
    tokens,
    Math.round(modalityBase * 0.8),
    Math.round(modalityBase * 0.55),
  );
  return Math.max(snippetScore, labelScore);
}

function buildAllCandidateHits(
  dataset: MediaWorkspaceDataset,
  workspaceId: string,
  query: string,
  mode: SearchMode,
): MediaSearchHit[] {
  const normQuery = normalizeQuery(query);
  const tokens = tokenizeQuery(query);
  const rightsById = new Map(dataset.rights.map((r) => [r.id, r]));
  const indexByAsset = new Map(dataset.indexStates.map((s) => [s.assetId, s]));
  const workspaceAssets = dataset.assets.filter((a) => a.workspaceId === workspaceId);
  const hits: MediaSearchHit[] = [];

  const isModalityFilter = VALID_MODALITIES.includes(mode as SearchModality);

  for (const asset of workspaceAssets) {
    const indexState = indexByAsset.get(asset.id);
    const freshnessStatus = checkIndexFreshness(asset, indexState);
    const rights = resolveRights(asset, rightsById);
    const assetObs = getObservationsForAsset(dataset, asset.id);
    const indexRevisionId = indexState?.indexRevisionId ?? 'unindexed';

    const metadataText = [
      asset.title,
      asset.description,
      asset.projectLabel,
      asset.seasonLabel,
      asset.language,
      ...asset.tags,
      ...(asset.demoAliases ?? []),
      asset.metadataNotes ?? '',
    ].join(' ');
    const assetMetaScore = normQuery
      ? scoreTextMatch(asset.title, normQuery, tokens, 36, 22) +
        scoreTextMatch(metadataText, normQuery, tokens, 24, 16)
      : 45;

    // 1. Whole-asset hit (especially important for images, unindexed assets, and 'assets' mode)
    const matchingAssetLevelObs = assetObs.filter((obs) => {
      if (isModalityFilter && obs.modality !== mode) return false;
      return normQuery ? scoreObservation(obs, normQuery, tokens) > 0 : true;
    });
    const assetHitMatchesQuery =
      !normQuery || assetMetaScore > 0 || matchingAssetLevelObs.length > 0;
    const includeAssetHit =
      mode === 'assets' ||
      (mode === 'all' &&
        (asset.mediaType === 'image' ||
          freshnessStatus === 'unindexed' ||
          freshnessStatus === 'error' ||
          assetObs.every((o) => o.target.kind === 'asset'))) ||
      (mode === 'metadata' && assetMetaScore > 0);

    if (includeAssetHit && assetHitMatchesQuery) {
      const modalities: SearchModality[] = [
        ...new Set([
          ...matchingAssetLevelObs.map((o) => o.modality),
          ...(assetMetaScore > 0 ? (['metadata'] as SearchModality[]) : []),
        ]),
      ];
      if (!isModalityFilter || modalities.includes(mode as SearchModality)) {
        const bestObsScore = matchingAssetLevelObs.reduce(
          (max, o) => Math.max(max, scoreObservation(o, normQuery, tokens)),
          0,
        );
        const totalScore = assetMetaScore + bestObsScore + Math.min(20, modalities.length * 6);
        hits.push({
          id: `hit-asset-${asset.id}`,
          target: {
            kind: 'asset',
            workspaceId: asset.workspaceId,
            assetId: asset.id,
            assetRevisionId: asset.assetRevisionId,
          },
          resultKind: 'asset',
          title: asset.title,
          assetLabel: `${asset.projectLabel} · ${asset.mediaType.toUpperCase()}`,
          mediaType: asset.mediaType,
          matchedObservationIds: matchingAssetLevelObs.map((o) => o.id),
          matchedModalities: modalities.length > 0 ? modalities : ['metadata'],
          explanation:
            freshnessStatus === 'unindexed'
              ? 'Matched Library asset metadata only (asset is currently unindexed).'
              : freshnessStatus === 'error'
                ? 'Matched Library asset metadata only (indexing error prevents observation search).'
                : normQuery
                  ? `Matched asset metadata and ${matchingAssetLevelObs.length} derived observation(s) for "${query.trim()}".`
                  : `Asset-level catalog projection (${asset.mediaType}) with ${assetObs.length} derived observation(s).`,
          indexRevisionId,
          rightsStateRef: rights.rightsStateRef,
          rightsStatus: rights.rightsStatus,
          rightsSummary: rights.rightsSummary,
          freshnessStatus,
          demoScore: Math.min(100, Math.max(10, totalScore)),
        });
      }
    }

    // 2. Temporal segment & moment candidate hits (grouped by exact [startMs, endMs) interval)
    if (mode === 'assets') continue;
    const temporalObs = assetObs.filter((obs) => obs.target.kind === 'segment');
    const byRange = new Map<string, MediaObservation[]>();
    for (const obs of temporalObs) {
      if (obs.target.kind !== 'segment') continue;
      const key = `${obs.target.segment.startMs}:${obs.target.segment.endMs}`;
      const list = byRange.get(key) ?? [];
      list.push(obs);
      byRange.set(key, list);
    }

    for (const [rangeKey, groupObs] of byRange.entries()) {
      const firstTarget = groupObs[0].target;
      if (firstTarget.kind !== 'segment') continue;
      const relevantObs = groupObs.filter((obs) => {
        if (isModalityFilter && obs.modality !== mode) return false;
        return normQuery ? scoreObservation(obs, normQuery, tokens) > 0 : true;
      });
      if (relevantObs.length === 0) {
        // If query matched asset metadata broadly and no modality filter excluded it, allow asset-scoped discovery
        if (normQuery && assetMetaScore >= 36 && !isModalityFilter) {
          relevantObs.push(...groupObs);
        } else {
          continue;
        }
      }
      const modalities = [...new Set(relevantObs.map((o) => o.modality))];
      const resultKind: MediaSearchHit['resultKind'] =
        modalities.length >= 2 || relevantObs.some((o) => o.modality === 'transcript')
          ? 'moment'
          : 'segment';
      if (mode === 'moments' && resultKind !== 'moment') continue;
      if (mode === 'segments' && resultKind !== 'segment') continue;

      const obsScores = relevantObs.map((o) => scoreObservation(o, normQuery, tokens));
      const maxObsScore = Math.max(...obsScores, 0);
      const multiModalityBonus = Math.min(18, (modalities.length - 1) * 9);
      const demoScore = Math.min(
        100,
        Math.max(
          12,
          maxObsScore + multiModalityBonus + (normQuery ? Math.round(assetMetaScore * 0.25) : 15),
        ),
      );
      const primary = relevantObs[0];
      const rangeText = formatTimeRange(firstTarget.segment.startMs, firstTarget.segment.endMs);
      hits.push({
        id: `hit-seg-${asset.id}-${rangeKey}`,
        target: {
          kind: 'segment',
          segment: { ...firstTarget.segment },
        },
        resultKind,
        title: asset.title,
        assetLabel: `${asset.seasonLabel} · ${primary.label}`,
        mediaType: asset.mediaType,
        matchedObservationIds: relevantObs.map((o) => o.id),
        matchedModalities: modalities,
        explanation: normQuery
          ? `Matched ${modalities.join(' + ')} at ${rangeText}: ${primary.matchedSnippet ?? primary.description}`
          : `${resultKind === 'moment' ? 'Moment candidate' : 'Indexed segment'} (${modalities.join(' + ')}) at ${rangeText}.`,
        indexRevisionId: primary.indexRevisionId,
        rightsStateRef: rights.rightsStateRef,
        rightsStatus: rights.rightsStatus,
        rightsSummary: rights.rightsSummary,
        freshnessStatus,
        demoScore,
      });
    }
  }

  return hits;
}

export function sortMediaResults(
  hits: readonly MediaSearchHit[],
  sortBy: SortKey,
  dataset: MediaWorkspaceDataset,
): MediaSearchHit[] {
  const assetById = new Map(dataset.assets.map((a) => [a.id, a]));
  const startOf = (h: MediaSearchHit) =>
    h.target.kind === 'segment' ? h.target.segment.startMs : 0;
  const durationOf = (h: MediaSearchHit) => {
    if (h.target.kind === 'segment') {
      return h.target.segment.endMs - h.target.segment.startMs;
    }
    return assetById.get(h.target.assetId)?.durationMs ?? 0;
  };

  return [...hits].toSorted((a, b) => {
    let diff = 0;
    if (sortBy === 'relevance') {
      diff = b.demoScore - a.demoScore;
    } else if (sortBy === 'title') {
      diff = a.title.localeCompare(b.title);
    } else if (sortBy === 'duration') {
      diff = durationOf(b) - durationOf(a);
    } else if (sortBy === 'timecode') {
      diff = startOf(a) - startOf(b);
    } else if (sortBy === 'freshness') {
      diff = FRESHNESS_ORDER[a.freshnessStatus] - FRESHNESS_ORDER[b.freshnessStatus];
    }
    if (diff !== 0) return diff;
    const scoreTie = b.demoScore - a.demoScore;
    if (scoreTie !== 0) return scoreTie;
    const titleTie = a.title.localeCompare(b.title);
    if (titleTie !== 0) return titleTie;
    return a.id.localeCompare(b.id);
  });
}

export function searchMedia(
  dataset: MediaWorkspaceDataset,
  workspaceId: string,
  query = '',
  filters: DiscoveryFilterState = createDefaultFilters(),
  mode: SearchMode = 'all',
  sortBy: SortKey = 'relevance',
  ast?: FilterGroup,
): MediaSearchHit[] {
  const candidates = buildAllCandidateHits(dataset, workspaceId, query, mode);
  const filtered = filterMediaResults(candidates, dataset, workspaceId, filters, ast);
  return sortMediaResults(filtered, sortBy, dataset);
}

export function resolveSearchHit(
  dataset: MediaWorkspaceDataset,
  hit: MediaSearchHit | undefined,
):
  | {
      hit: MediaSearchHit;
      asset: LibraryAssetFixture;
      observations: MediaObservation[];
      missingObservationIds: string[];
    }
  | undefined {
  if (!hit) return undefined;
  const assetId = hit.target.kind === 'asset' ? hit.target.assetId : hit.target.segment.assetId;
  const asset = dataset.assets.find((a) => a.id === assetId);
  if (!asset) return undefined;
  const obsById = new Map(dataset.observations.map((o) => [o.id, o]));
  const observations: MediaObservation[] = [];
  const missingObservationIds: string[] = [];
  for (const id of hit.matchedObservationIds) {
    const found = obsById.get(id);
    if (found) observations.push(found);
    else missingObservationIds.push(id);
  }
  return { hit, asset, observations, missingObservationIds };
}
