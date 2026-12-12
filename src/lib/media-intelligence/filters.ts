import type {
  DiscoveryFilterState,
  FilterCondition,
  FilterGroup,
  LibraryAssetFixture,
  MediaObservation,
  MediaSearchHit,
  MediaWorkspaceDataset,
} from './models.ts';
import { validateFilterAst } from './validators.ts';

export interface HitEvaluationContext {
  hit: MediaSearchHit;
  asset: LibraryAssetFixture;
  observations: MediaObservation[];
}

export function evaluateFilterCondition(
  condition: FilterCondition,
  ctx: HitEvaluationContext,
): boolean {
  const { field, operator, value } = condition;

  if (field === 'rightsAllowed') {
    const allowed = ctx.hit.rightsStatus === 'use-allowed';
    return operator === 'eq' ? allowed === value : allowed !== value;
  }

  if (field === 'modality') {
    const mods = ctx.hit.matchedModalities;
    if (operator === 'eq' && typeof value === 'string') return mods.includes(value as never);
    if (operator === 'neq' && typeof value === 'string') return !mods.includes(value as never);
    if (operator === 'in' && Array.isArray(value)) {
      return value.some((item) => mods.includes(item as never));
    }
    return false;
  }

  if (field === 'reviewStatus') {
    const statuses = ctx.observations.map((o) => o.reviewStatus);
    if (operator === 'eq' && typeof value === 'string') return statuses.includes(value as never);
    if (operator === 'neq' && typeof value === 'string') {
      return statuses.length === 0 || statuses.some((s) => s !== value);
    }
    if (operator === 'in' && Array.isArray(value)) {
      return value.some((item) => statuses.includes(item as never));
    }
    return false;
  }

  const scalar =
    field === 'mediaType'
      ? ctx.asset.mediaType
      : field === 'projectId'
        ? ctx.asset.projectId
        : ctx.asset.language;

  if (operator === 'eq' && typeof value === 'string') {
    return scalar.toLowerCase() === value.toLowerCase();
  }
  if (operator === 'neq' && typeof value === 'string') {
    return scalar.toLowerCase() !== value.toLowerCase();
  }
  if (operator === 'in' && Array.isArray(value)) {
    return value.some((item) => scalar.toLowerCase() === item.toLowerCase());
  }
  if (operator === 'contains' && typeof value === 'string') {
    return scalar.toLowerCase().includes(value.toLowerCase());
  }
  return false;
}

/**
 * Pure recursive Filter AST evaluation (no eval or dynamic code generation).
 * Empty root group matches all items; empty nested OR group evaluates to false;
 * empty nested AND group evaluates to true.
 */
export function evaluateFilterGroup(
  group: FilterGroup,
  ctx: HitEvaluationContext,
  isRoot = true,
): boolean {
  if (group.children.length === 0) {
    return isRoot ? true : group.combinator === 'AND';
  }
  if (group.combinator === 'AND') {
    return group.children.every((child) =>
      child.kind === 'condition'
        ? evaluateFilterCondition(child, ctx)
        : evaluateFilterGroup(child, ctx, false),
    );
  }
  return group.children.some((child) =>
    child.kind === 'condition'
      ? evaluateFilterCondition(child, ctx)
      : evaluateFilterGroup(child, ctx, false),
  );
}

export function evaluateFilterAst(group: FilterGroup, ctx: HitEvaluationContext): boolean {
  const validation = validateFilterAst(group);
  if (!validation.valid) return false;
  return evaluateFilterGroup(group, ctx, true);
}

export function createDefaultFilters(): DiscoveryFilterState {
  return {
    projectId: 'all',
    season: 'all',
    mediaTypes: [],
    sourceState: 'all',
    language: 'all',
    minDurationSec: null,
    maxDurationSec: null,
    rightsStatuses: [],
    freshnessStatuses: [],
    reviewStatuses: [],
  };
}

export function countActiveFilters(filters: DiscoveryFilterState): number {
  let count = 0;
  if (filters.projectId !== 'all') count++;
  if (filters.season !== 'all') count++;
  if (filters.mediaTypes.length > 0) count++;
  if (filters.sourceState !== 'all') count++;
  if (filters.language !== 'all') count++;
  if (filters.minDurationSec !== null || filters.maxDurationSec !== null) count++;
  if (filters.rightsStatuses.length > 0) count++;
  if (filters.freshnessStatuses.length > 0) count++;
  if (filters.reviewStatuses.length > 0) count++;
  return count;
}

export function filterMediaResults(
  hits: readonly MediaSearchHit[],
  dataset: MediaWorkspaceDataset,
  workspaceId: string,
  filters: DiscoveryFilterState,
  ast?: FilterGroup,
): MediaSearchHit[] {
  const assetById = new Map(dataset.assets.map((a) => [a.id, a]));
  const obsById = new Map(dataset.observations.map((o) => [o.id, o]));

  if (ast && !validateFilterAst(ast).valid) {
    return [];
  }

  return hits.filter((hit) => {
    const hitWorkspace =
      hit.target.kind === 'asset' ? hit.target.workspaceId : hit.target.segment.workspaceId;
    if (hitWorkspace !== workspaceId) return false;

    const assetId = hit.target.kind === 'asset' ? hit.target.assetId : hit.target.segment.assetId;
    const asset = assetById.get(assetId);
    if (!asset || asset.workspaceId !== workspaceId) return false;

    if (filters.projectId !== 'all' && asset.projectId !== filters.projectId) return false;
    if (filters.season !== 'all' && asset.seasonLabel !== filters.season) return false;
    if (filters.mediaTypes.length > 0 && !filters.mediaTypes.includes(asset.mediaType))
      return false;
    if (filters.sourceState !== 'all' && asset.sourceState !== filters.sourceState) return false;
    if (filters.language !== 'all' && asset.language !== filters.language) return false;

    if (filters.minDurationSec !== null) {
      if (asset.durationMs === null || asset.durationMs < filters.minDurationSec * 1000) {
        return false;
      }
    }
    if (filters.maxDurationSec !== null) {
      if (asset.durationMs === null || asset.durationMs > filters.maxDurationSec * 1000) {
        return false;
      }
    }

    if (filters.rightsStatuses.length > 0 && !filters.rightsStatuses.includes(hit.rightsStatus)) {
      return false;
    }
    if (
      filters.freshnessStatuses.length > 0 &&
      !filters.freshnessStatuses.includes(hit.freshnessStatus)
    ) {
      return false;
    }

    const obs = hit.matchedObservationIds
      .map((id) => obsById.get(id))
      .filter((item): item is MediaObservation => Boolean(item));

    if (filters.reviewStatuses.length > 0) {
      if (obs.length === 0 || !obs.some((o) => filters.reviewStatuses.includes(o.reviewStatus))) {
        return false;
      }
    }

    if (ast) {
      return evaluateFilterGroup(ast, { hit, asset, observations: obs }, true);
    }
    return true;
  });
}
