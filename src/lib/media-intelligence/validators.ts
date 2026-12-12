import type {
  DiscoveryHandoff,
  FilterCondition,
  FilterField,
  FilterGroup,
  FilterOperator,
  MediaSegmentRef,
  MediaType,
  MediaWorkspaceDataset,
  ObservationReviewStatus,
  SearchModality,
} from './models.ts';

export const VALID_MODALITIES: readonly SearchModality[] = [
  'transcript',
  'visual',
  'ocr',
  'audio',
  'metadata',
];

export const VALID_MEDIA_TYPES: readonly MediaType[] = ['video', 'audio', 'image', 'other'];

export const VALID_REVIEW_STATUSES: readonly ObservationReviewStatus[] = [
  'machine-generated',
  'human-reviewed',
  'rejected',
];

export const VALID_FILTER_FIELDS: readonly FilterField[] = [
  'modality',
  'mediaType',
  'projectId',
  'language',
  'reviewStatus',
  'rightsAllowed',
];

export const VALID_FILTER_OPERATORS: readonly FilterOperator[] = ['eq', 'neq', 'in', 'contains'];

export const MAX_FILTER_AST_DEPTH = 4;

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateMediaSegment(
  segment: MediaSegmentRef,
  assetDurationMs?: number | null,
): ValidationResult {
  const errors: string[] = [];
  if (!segment.workspaceId.trim()) errors.push('Segment requires a workspaceId.');
  if (!segment.assetId.trim()) errors.push('Segment requires an assetId.');
  if (!segment.assetRevisionId.trim()) errors.push('Segment requires an assetRevisionId.');
  if (!Number.isInteger(segment.startMs) || segment.startMs < 0) {
    errors.push('startMs must be a non-negative integer in milliseconds.');
  }
  if (!Number.isInteger(segment.endMs) || segment.endMs <= segment.startMs) {
    errors.push('endMs must be an integer strictly greater than startMs ([startMs, endMs)).');
  }
  if (assetDurationMs !== undefined && assetDurationMs !== null) {
    if (!Number.isFinite(assetDurationMs) || assetDurationMs <= 0) {
      errors.push('Asset does not have a valid positive temporal duration.');
    } else if (segment.endMs > assetDurationMs) {
      errors.push(`endMs (${segment.endMs}) exceeds assetDurationMs (${assetDurationMs}).`);
    }
  }
  return { valid: errors.length === 0, errors };
}

function validateEnumValue(field: FilterField, value: string): string | null {
  if (field === 'modality' && !VALID_MODALITIES.includes(value as SearchModality)) {
    return `Invalid modality value "${value}".`;
  }
  if (field === 'mediaType' && !VALID_MEDIA_TYPES.includes(value as MediaType)) {
    return `Invalid mediaType value "${value}".`;
  }
  if (
    field === 'reviewStatus' &&
    !VALID_REVIEW_STATUSES.includes(value as ObservationReviewStatus)
  ) {
    return `Invalid reviewStatus value "${value}".`;
  }
  return null;
}

export function validateFilterCondition(condition: FilterCondition): ValidationResult {
  const errors: string[] = [];
  if (condition.kind !== 'condition') {
    return { valid: false, errors: ['Expected filter condition node.'] };
  }
  if (!VALID_FILTER_FIELDS.includes(condition.field)) {
    errors.push(`Unsupported filter field "${String(condition.field)}".`);
  }
  if (!VALID_FILTER_OPERATORS.includes(condition.operator)) {
    errors.push(`Unsupported filter operator "${String(condition.operator)}".`);
  }
  if (errors.length) return { valid: false, errors };

  const { field, operator, value } = condition;
  if (field === 'rightsAllowed') {
    if (operator !== 'eq' && operator !== 'neq') {
      errors.push('rightsAllowed only supports "eq" or "neq".');
    }
    if (typeof value !== 'boolean') {
      errors.push('rightsAllowed requires a boolean value.');
    }
    return { valid: errors.length === 0, errors };
  }

  if (operator === 'contains') {
    if (field !== 'projectId' && field !== 'language') {
      errors.push(`Operator "contains" is only permitted on textual fields (not "${field}").`);
    }
    if (typeof value !== 'string' || !value.trim()) {
      errors.push('Operator "contains" requires a nonempty string value.');
    }
    return { valid: errors.length === 0, errors };
  }

  if (operator === 'in') {
    if (!Array.isArray(value) || value.length === 0) {
      errors.push('Operator "in" requires a nonempty array of strings.');
      return { valid: false, errors };
    }
    for (const item of value) {
      if (typeof item !== 'string' || !item.trim()) {
        errors.push('Operator "in" array entries must be nonempty strings.');
        continue;
      }
      const enumErr = validateEnumValue(field, item);
      if (enumErr) errors.push(enumErr);
    }
    return { valid: errors.length === 0, errors };
  }

  // eq / neq on non-boolean fields
  if (typeof value !== 'string' || !value.trim()) {
    errors.push(`Field "${field}" with operator "${operator}" requires a nonempty string value.`);
    return { valid: false, errors };
  }
  const enumErr = validateEnumValue(field, value);
  if (enumErr) errors.push(enumErr);

  return { valid: errors.length === 0, errors };
}

/**
 * Pure recursive Filter AST validator.
 * Bounds nesting depth, checks field/operator/value typing, and rejects malformed trees safely.
 * Empty AND group evaluates to true (no constraints); empty OR group evaluates to true when root
 * or false as a nested branch (documented explicitly in filters.ts).
 */
export function validateFilterAst(
  group: FilterGroup,
  maxDepth = MAX_FILTER_AST_DEPTH,
  currentDepth = 1,
): ValidationResult {
  const errors: string[] = [];
  if (!group || group.kind !== 'group') {
    return { valid: false, errors: ['Filter AST root must be a FilterGroup.'] };
  }
  if (group.combinator !== 'AND' && group.combinator !== 'OR') {
    errors.push(`Invalid combinator "${String(group.combinator)}".`);
  }
  if (!Array.isArray(group.children)) {
    return { valid: false, errors: ['FilterGroup children must be an array.'] };
  }
  if (currentDepth > maxDepth) {
    errors.push(`Filter AST nesting exceeds maximum depth of ${maxDepth}.`);
    return { valid: false, errors };
  }

  for (const child of group.children) {
    if (!child || typeof child !== 'object') {
      errors.push('FilterGroup child must be a FilterCondition or FilterGroup.');
      continue;
    }
    if (child.kind === 'condition') {
      const res = validateFilterCondition(child);
      if (!res.valid) errors.push(...res.errors);
    } else if (child.kind === 'group') {
      const res = validateFilterAst(child, maxDepth, currentDepth + 1);
      if (!res.valid) errors.push(...res.errors);
    } else {
      errors.push('Unknown Filter AST node kind.');
    }
  }
  return { valid: errors.length === 0, errors };
}

export function validateDiscoveryHandoff(
  handoff: DiscoveryHandoff,
  dataset: MediaWorkspaceDataset,
): ValidationResult {
  const errors: string[] = [];
  const assetId =
    handoff.source.kind === 'asset' ? handoff.source.assetId : handoff.source.segment.assetId;
  const assetRevisionId =
    handoff.source.kind === 'asset'
      ? handoff.source.assetRevisionId
      : handoff.source.segment.assetRevisionId;
  const asset = dataset.assets.find(
    (item) => item.id === assetId && item.workspaceId === handoff.workspaceId,
  );
  if (!asset) {
    errors.push(`Source asset "${assetId}" does not exist in workspace "${handoff.workspaceId}".`);
    return { valid: false, errors };
  }
  if (asset.assetRevisionId !== assetRevisionId) {
    errors.push(
      `Source revision "${assetRevisionId}" does not match current Library revision "${asset.assetRevisionId}".`,
    );
  }
  if (handoff.source.kind === 'segment') {
    const segResult = validateMediaSegment(handoff.source.segment, asset.durationMs);
    if (!segResult.valid) errors.push(...segResult.errors);
  }
  for (const obsId of handoff.observationIds) {
    const obs = dataset.observations.find((item) => item.id === obsId);
    if (!obs) {
      errors.push(`Referenced observation "${obsId}" does not exist.`);
    }
  }
  if (handoff.dispatched !== false) {
    errors.push('Frontend-only handoffs must remain non-dispatched previews.');
  }
  return { valid: errors.length === 0, errors };
}
