import type {
  ID,
  IngestFixtureSource,
  IngestMode,
  IngestPlacementMode,
  IngestPlan,
  LibraryWorkspaceDataset,
} from './models.ts';
import { formatBytes, summarizeStorageLocation } from './storage.ts';

export interface BuildIngestPlanInput {
  id: ID;
  workspaceId: ID;
  source: IngestFixtureSource | undefined;
  mode: IngestMode;
  displayName: string;
  targetStorageId: ID;
  collectionId?: ID;
  tags: string[];
  licenseDecision: 'unknown' | 'documented' | 'cleared-internal';
  duplicateReviewAcknowledged: boolean;
  dataset: LibraryWorkspaceDataset;
}

/**
 * Models placement strategy (reference-in-place vs managed-copy) separately from verification prerequisites,
 * enforcing all required failure cases without performing any real filesystem I/O.
 */
export function buildIngestPlan(input: BuildIngestPlanInput): IngestPlan {
  const {
    id,
    workspaceId,
    source,
    mode,
    displayName,
    targetStorageId,
    collectionId,
    tags,
    licenseDecision,
    duplicateReviewAcknowledged,
    dataset,
  } = input;

  const placementStrategy: IngestPlacementMode =
    mode === 'reference-in-place' ? 'reference-in-place' : 'managed-copy';
  const verificationRequired = mode === 'verified-ingest';

  const errors: string[] = [];
  const warnings: string[] = [];
  const matchedExistingAssetIds: ID[] = [];

  if (!source) {
    errors.push('Select a local fixture source to inspect before ingest.');
    return {
      id,
      workspaceId,
      sourceId: '',
      mode,
      placementStrategy,
      verificationRequired,
      displayName: displayName.trim(),
      targetStorageId,
      collectionId,
      tags,
      licenseDecision,
      matchedExistingAssetIds,
      duplicateReviewAcknowledged,
      valid: false,
      errors,
      warnings,
    };
  }

  if (source.workspaceId !== workspaceId) {
    errors.push('Source fixture belongs to a different Workspace.');
  }

  if (!displayName.trim()) {
    errors.push('Display name is required.');
  }

  if (!source.sourceAvailable) {
    errors.push(`Missing source fixture: "${source.filename}" is currently unreachable.`);
  }

  if (
    !source.relativePath.trim() ||
    source.relativePath.includes('..') ||
    /^[a-zA-Z]:\\/.test(source.relativePath)
  ) {
    errors.push(`Invalid platform-neutral relative path reference ("${source.relativePath}").`);
  }

  // Detect duplicate candidates by SHA-256 within workspace (never auto-merge!)
  if (source.sha256) {
    const workspaceAssetIds = new Set(
      dataset.assets.filter((a) => a.workspaceId === workspaceId).map((a) => a.id),
    );
    for (const v of dataset.versions) {
      if (workspaceAssetIds.has(v.assetId) && v.contentFingerprint === source.sha256) {
        if (!matchedExistingAssetIds.includes(v.assetId)) {
          matchedExistingAssetIds.push(v.assetId);
        }
      }
    }
  }

  if (matchedExistingAssetIds.length > 0) {
    warnings.push(
      `Duplicate content candidate detected against ${matchedExistingAssetIds.join(', ')}. Library will NOT auto-merge; explicit identity and rights review is required.`,
    );
    if (!duplicateReviewAcknowledged) {
      errors.push(
        'Acknowledge duplicate identity & rights review before registering a separate canonical record.',
      );
    }
  }

  if (!source.knownRights && licenseDecision === 'unknown') {
    warnings.push(
      'Rights information is Unknown: asset will be registered as UNKNOWN (never automatically cleared).',
    );
  }

  if (placementStrategy === 'reference-in-place') {
    const srcStorage = dataset.storageLocations.find((s) => s.id === source.sourceStorageId);
    if (!srcStorage || srcStorage.workspaceId !== workspaceId) {
      errors.push('Source storage location is unavailable in the active Workspace.');
    } else if (srcStorage.connectivity === 'offline') {
      errors.push(`Source storage "${srcStorage.displayName}" is offline.`);
    }
    warnings.push(
      'Reference in Place creates no new managed copy; moving or disconnecting the source drive later will mark this asset offline/missing.',
    );
  } else {
    const dest = dataset.storageLocations.find((s) => s.id === targetStorageId);
    if (!dest || dest.workspaceId !== workspaceId) {
      errors.push('Select a valid managed destination storage location in the active Workspace.');
    } else {
      if (dest.connectivity === 'offline') {
        errors.push(`Destination storage "${dest.displayName}" is offline.`);
      } else if (dest.connectivity === 'unknown') {
        warnings.push(`Destination storage "${dest.displayName}" connectivity is unknown.`);
      }
      const stats = summarizeStorageLocation(dest, dataset);
      if (stats.hasUnknownCapacity) {
        warnings.push(
          `Destination storage "${dest.displayName}" capacity is unknown; simulated copy proceeds without space guarantee.`,
        );
      } else if (stats.remainingBytes !== undefined && source.sizeBytes > stats.remainingBytes) {
        errors.push(
          `Insufficient known capacity on "${dest.displayName}" (needs ${formatBytes(source.sizeBytes)}, remaining ${formatBytes(stats.remainingBytes)}).`,
        );
      }
    }
  }

  if (verificationRequired) {
    if (!source.sha256) {
      errors.push(
        'Verified Ingest requires an expected checksum fixture on the source; checksum is missing.',
      );
    } else if (
      source.observedDestinationSha256 &&
      source.observedDestinationSha256 !== source.sha256
    ) {
      errors.push(
        `Simulated checksum mismatch: expected ${source.sha256.slice(0, 12)}… but destination fixture returned ${source.observedDestinationSha256.slice(0, 12)}…. Registration blocked.`,
      );
    }
  }

  return {
    id,
    workspaceId,
    sourceId: source.id,
    mode,
    placementStrategy,
    verificationRequired,
    displayName: displayName.trim(),
    targetStorageId:
      placementStrategy === 'reference-in-place' ? source.sourceStorageId : targetStorageId,
    collectionId,
    tags: [...new Set(tags.map((t) => t.trim()).filter(Boolean))],
    licenseDecision,
    matchedExistingAssetIds,
    duplicateReviewAcknowledged,
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
