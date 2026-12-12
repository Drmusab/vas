import type {
  AssetRecord,
  FileAvailability,
  FileInstance,
  ID,
  IntegrityState,
  LibraryWorkspaceDataset,
  StorageLocation,
  StorageTransferPlan,
} from './models.ts';
import { getOriginalFilesForVersion, resolveRenditions } from './validators.ts';
import { calculateDependencyImpact } from './dependencies.ts';

export type ResilienceCategory =
  | 'multiple-reachable-originals'
  | 'single-reachable-original'
  | 'offline-originals-only'
  | 'no-verified-reachable-original'
  | 'proxy-only-original-unavailable'
  | 'all-originals-missing'
  | 'integrity-mismatch'
  | 'unknown-storage-state';

export interface StorageResilienceReport {
  assetId: ID;
  versionId: ID;
  category: ResilienceCategory;
  severity: 'ok' | 'warning' | 'critical';
  headline: string;
  totalOriginals: number;
  reachableOriginals: number;
  verifiedOriginals: number;
  reachableAndVerifiedOriginals: number;
  offlineOriginals: number;
  missingOriginals: number;
  corruptOrMismatchOriginals: number;
  distinctFailureDomains: number;
  reachableProxyCount: number;
  warnings: string[];
  originalFiles: {
    file: FileInstance;
    storage?: StorageLocation;
    effectiveAvailability: FileAvailability;
    reachable: boolean;
    verified: boolean;
  }[];
}

export interface StorageLocationStats {
  location: StorageLocation;
  registeredFileCount: number;
  vasManagedBytes: number;
  reportedUsedBytes?: number;
  reportedCapacityBytes?: number;
  remainingBytes?: number;
  usedPercent?: number;
  hasUnknownCapacity: boolean;
  verifiedFileCount: number;
  unverifiedOrIssueCount: number;
  healthLabel: 'Healthy (Fixture)' | 'Needs Attention' | 'Offline' | 'Capacity Unknown';
}

export function formatBytes(bytes: number | undefined | null): string {
  if (bytes === undefined || bytes === null || !Number.isFinite(bytes) || bytes < 0) {
    return 'Unknown';
  }
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let idx = 0;
  let value = bytes;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx++;
  }
  return `${value >= 100 || idx === 0 ? Math.round(value) : value.toFixed(1)} ${units[idx]}`;
}

export function effectiveFileAvailability(
  file: FileInstance,
  storage?: StorageLocation,
): FileAvailability {
  if (file.availability === 'corrupt' || file.availability === 'missing') {
    return file.availability;
  }
  if (!storage || storage.connectivity === 'unknown') {
    return file.availability === 'online' ? 'unknown' : file.availability;
  }
  if (storage.connectivity === 'offline') {
    return 'offline';
  }
  return file.availability;
}

export function deriveAssetAvailability(
  asset: AssetRecord,
  dataset: LibraryWorkspaceDataset,
  versionId: ID = asset.currentVersionId,
): FileAvailability {
  const originals = getOriginalFilesForVersion(versionId, dataset);
  if (originals.length === 0) return 'missing';

  const states = originals.map((f) => {
    const storage = dataset.storageLocations.find((s) => s.id === f.storageLocationId);
    return effectiveFileAvailability(f, storage);
  });

  if (states.includes('online')) return 'online';
  if (states.includes('verifying')) return 'verifying';
  if (states.includes('corrupt')) return 'corrupt';
  if (states.includes('offline')) return 'offline';
  if (states.includes('unknown')) return 'unknown';
  return 'missing';
}

export function deriveIntegrityState(
  asset: AssetRecord,
  dataset: LibraryWorkspaceDataset,
  versionId: ID = asset.currentVersionId,
): IntegrityState {
  const originals = getOriginalFilesForVersion(versionId, dataset);
  if (originals.length === 0) return 'unknown';

  const states = originals.map((f) => f.integrityState);
  if (states.includes('mismatch')) return 'mismatch';

  // Prefer verified state among reachable copies, but distinguish offline verified from stale/unverified
  const reachableOriginals = originals.filter((f) => {
    const storage = dataset.storageLocations.find((s) => s.id === f.storageLocationId);
    return effectiveFileAvailability(f, storage) === 'online';
  });

  if (reachableOriginals.some((f) => f.integrityState === 'verified')) return 'verified';
  if (states.includes('stale')) return 'stale';
  if (states.includes('unverified')) return 'unverified';
  if (states.includes('verified')) return 'verified';
  return 'unknown';
}

export function evaluateStorageResilience(
  asset: AssetRecord,
  dataset: LibraryWorkspaceDataset,
  versionId: ID = asset.currentVersionId,
): StorageResilienceReport {
  const originals = getOriginalFilesForVersion(versionId, dataset);
  const renditions = resolveRenditions(asset, dataset, versionId);
  const reachableProxyCount = renditions.filter(
    (r) => r.rendition.kind === 'proxy' && r.reachable,
  ).length;

  const detailed = originals.map((file) => {
    const storage = dataset.storageLocations.find((s) => s.id === file.storageLocationId);
    const effective = effectiveFileAvailability(file, storage);
    const reachable = effective === 'online';
    const verified = file.integrityState === 'verified';
    return {
      file,
      storage,
      effectiveAvailability: effective,
      reachable,
      verified,
    };
  });

  const totalOriginals = detailed.length;
  const reachableOriginals = detailed.filter((d) => d.reachable).length;
  const verifiedOriginals = detailed.filter((d) => d.verified).length;
  const reachableAndVerifiedOriginals = detailed.filter((d) => d.reachable && d.verified).length;
  const offlineOriginals = detailed.filter((d) => d.effectiveAvailability === 'offline').length;
  const missingOriginals = detailed.filter((d) => d.effectiveAvailability === 'missing').length;
  const corruptOrMismatchOriginals = detailed.filter(
    (d) => d.effectiveAvailability === 'corrupt' || d.file.integrityState === 'mismatch',
  ).length;
  const unknownOriginals = detailed.filter((d) => d.effectiveAvailability === 'unknown').length;

  const reachableDomains = new Set(
    detailed.filter((d) => d.reachable && d.storage).map((d) => d.storage!.failureDomain),
  );
  const allDomains = new Set(
    detailed.filter((d) => d.storage).map((d) => d.storage!.failureDomain),
  );
  const distinctFailureDomains = reachableDomains.size || allDomains.size;

  const warnings: string[] = [];

  if (reachableOriginals > 1 && reachableDomains.size < 2) {
    warnings.push(
      'Multiple reachable originals share the same failure domain; physical redundancy is not isolated.',
    );
  }
  if (reachableOriginals === 1) {
    warnings.push(
      'Single reachable original copy — losing this storage instance would isolate the source version.',
    );
  }
  if (reachableOriginals === 0 && reachableProxyCount > 0) {
    warnings.push(
      'A local proxy is available for preview, but proxies never substitute for canonical original media.',
    );
  }
  if (offlineOriginals > 0 && verifiedOriginals > 0 && reachableAndVerifiedOriginals === 0) {
    warnings.push(
      'Previously verified copies are currently offline; accessibility cannot be inferred from historical verification.',
    );
  }
  if (corruptOrMismatchOriginals > 0) {
    warnings.push(
      'Integrity mismatch or corrupt original detected; verification review is required.',
    );
  }

  let category: ResilienceCategory;
  let severity: 'ok' | 'warning' | 'critical';
  let headline: string;

  if (corruptOrMismatchOriginals > 0 && reachableAndVerifiedOriginals === 0) {
    category = 'integrity-mismatch';
    severity = 'critical';
    headline = 'Integrity mismatch or corrupt original with no verified fallback';
  } else if (totalOriginals === 0 || missingOriginals === totalOriginals) {
    category =
      reachableProxyCount > 0 ? 'proxy-only-original-unavailable' : 'all-originals-missing';
    severity = 'critical';
    headline =
      reachableProxyCount > 0
        ? 'Proxy available locally, but all original File Instances are missing'
        : 'All known original File Instances are missing';
  } else if (reachableOriginals === 0 && offlineOriginals > 0) {
    category =
      reachableProxyCount > 0 ? 'proxy-only-original-unavailable' : 'offline-originals-only';
    severity = 'warning';
    headline =
      reachableProxyCount > 0
        ? 'Proxy reachable locally; canonical original is offline only'
        : 'Only offline original copies are currently known';
  } else if (reachableOriginals === 0 && unknownOriginals > 0) {
    category = 'unknown-storage-state';
    severity = 'warning';
    headline = 'Storage connectivity is unknown for original File Instances';
  } else if (reachableOriginals > 0 && reachableAndVerifiedOriginals === 0) {
    category = 'no-verified-reachable-original';
    severity = 'warning';
    headline = 'Reachable original exists, but no reachable copy is currently verified';
  } else if (reachableOriginals === 1) {
    category = 'single-reachable-original';
    severity = 'warning';
    headline = 'Single reachable verified original (no live redundant replica)';
  } else {
    category = 'multiple-reachable-originals';
    severity = reachableDomains.size >= 2 ? 'ok' : 'warning';
    headline =
      reachableDomains.size >= 2
        ? `${reachableOriginals} reachable originals across ${reachableDomains.size} failure domains`
        : `${reachableOriginals} reachable originals on the same failure domain`;
  }

  return {
    assetId: asset.id,
    versionId,
    category,
    severity,
    headline,
    totalOriginals,
    reachableOriginals,
    verifiedOriginals,
    reachableAndVerifiedOriginals,
    offlineOriginals,
    missingOriginals,
    corruptOrMismatchOriginals,
    distinctFailureDomains,
    reachableProxyCount,
    warnings,
    originalFiles: detailed,
  };
}

export function summarizeStorageLocation(
  location: StorageLocation,
  dataset: LibraryWorkspaceDataset,
): StorageLocationStats {
  const files = dataset.fileInstances.filter((f) => f.storageLocationId === location.id);
  const vasManagedBytes = files.reduce(
    (sum, f) => sum + (Number.isFinite(f.sizeBytes) ? f.sizeBytes : 0),
    0,
  );
  const verifiedFileCount = files.filter((f) => f.integrityState === 'verified').length;
  const unverifiedOrIssueCount = files.length - verifiedFileCount;

  const hasCapacity =
    typeof location.capacityBytes === 'number' &&
    Number.isFinite(location.capacityBytes) &&
    location.capacityBytes > 0;
  const hasUsed =
    typeof location.usedBytes === 'number' &&
    Number.isFinite(location.usedBytes) &&
    location.usedBytes >= 0;

  const remainingBytes =
    hasCapacity && hasUsed ? Math.max(0, location.capacityBytes! - location.usedBytes!) : undefined;
  const usedPercent =
    hasCapacity && hasUsed
      ? Math.min(100, Math.round((location.usedBytes! / location.capacityBytes!) * 100))
      : undefined;

  let healthLabel: StorageLocationStats['healthLabel'];
  if (location.connectivity === 'offline') {
    healthLabel = 'Offline';
  } else if (location.connectivity === 'unknown' || !hasCapacity) {
    healthLabel = 'Capacity Unknown';
  } else if (
    unverifiedOrIssueCount > 0 ||
    files.some((f) => f.availability === 'missing' || f.availability === 'corrupt') ||
    (usedPercent !== undefined && usedPercent >= 90)
  ) {
    healthLabel = 'Needs Attention';
  } else {
    healthLabel = 'Healthy (Fixture)';
  }

  return {
    location,
    registeredFileCount: files.length,
    vasManagedBytes,
    reportedUsedBytes: hasUsed ? location.usedBytes : undefined,
    reportedCapacityBytes: hasCapacity ? location.capacityBytes : undefined,
    remainingBytes,
    usedPercent,
    hasUnknownCapacity: !hasCapacity,
    verifiedFileCount,
    unverifiedOrIssueCount,
    healthLabel,
  };
}

export function validateTransferPlan(params: {
  id: ID;
  asset: AssetRecord;
  versionId: ID;
  fileInstance: FileInstance;
  action: 'copy' | 'move' | 'remove';
  targetStorageId?: ID;
  dataset: LibraryWorkspaceDataset;
}): StorageTransferPlan {
  const { id, asset, versionId, fileInstance, action, targetStorageId, dataset } = params;
  const errors: string[] = [];
  const warnings: string[] = [];

  if (fileInstance.owner.kind === 'rendition' && action === 'remove') {
    warnings.push('Removing a derived rendition does not remove the canonical original asset.');
  }

  const resilience = evaluateStorageResilience(asset, dataset, versionId);
  const isOriginal = fileInstance.owner.kind === 'original';
  const fileDetail = resilience.originalFiles.find((d) => d.file.id === fileInstance.id);

  let remainingOriginals = resilience.totalOriginals;
  let remainingReachableOriginals = resilience.reachableOriginals;
  let remainingVerifiedOriginals = resilience.verifiedOriginals;

  if (isOriginal && action === 'remove') {
    remainingOriginals = Math.max(0, resilience.totalOriginals - 1);
    if (fileDetail?.reachable) {
      remainingReachableOriginals = Math.max(0, resilience.reachableOriginals - 1);
    }
    if (fileDetail?.verified) {
      remainingVerifiedOriginals = Math.max(0, resilience.verifiedOriginals - 1);
    }

    if (remainingOriginals === 0) {
      errors.push(
        'Blocked (Last-Copy Safety): cannot remove the last known original File Instance for this version.',
      );
    } else if (remainingReachableOriginals === 0) {
      errors.push(
        'Blocked (Last-Copy Safety): removing this copy would leave zero reachable originals (proxies do not count as canonical backups).',
      );
    } else if (resilience.verifiedOriginals > 0 && remainingVerifiedOriginals === 0) {
      errors.push(
        'Blocked (Last-Copy Safety): removing this copy would eliminate the last verified original File Instance.',
      );
    }
  }

  if (action === 'copy' || action === 'move') {
    const dest = dataset.storageLocations.find((s) => s.id === targetStorageId);
    if (!dest) {
      errors.push('Select a valid target storage location.');
    } else if (dest.workspaceId !== asset.workspaceId) {
      errors.push('Target storage location belongs to a different Workspace.');
    } else {
      if (dest.id === fileInstance.storageLocationId) {
        errors.push('Target storage location must differ from the source location.');
      }
      if (dest.connectivity === 'offline') {
        errors.push(`Target storage "${dest.displayName}" is currently offline.`);
      } else if (dest.connectivity === 'unknown') {
        warnings.push(
          `Target storage "${dest.displayName}" connectivity is unknown; simulated confirmation required.`,
        );
      }
      const stats = summarizeStorageLocation(dest, dataset);
      if (stats.hasUnknownCapacity) {
        warnings.push(
          `Target storage "${dest.displayName}" capacity is unknown; space sufficiency cannot be verified.`,
        );
      } else if (
        stats.remainingBytes !== undefined &&
        fileInstance.sizeBytes > stats.remainingBytes
      ) {
        errors.push(
          `Insufficient known capacity on "${dest.displayName}" (needs ${formatBytes(fileInstance.sizeBytes)}, remaining ${formatBytes(stats.remainingBytes)}).`,
        );
      }
    }
  }

  const impact = calculateDependencyImpact(
    asset.id,
    action === 'remove' ? 'remove-file' : 'move-file',
    dataset,
  );
  if (impact.directlyAffected.length > 0 && action !== 'copy') {
    warnings.push(
      `${impact.directlyAffected.length} usage reference(s) depend on this asset; verify availability before completing simulated ${action}.`,
    );
  }

  return {
    id,
    workspaceId: asset.workspaceId,
    assetId: asset.id,
    assetVersionId: versionId,
    fileInstanceId: fileInstance.id,
    action,
    targetStorageId,
    valid: errors.length === 0,
    blocked: errors.length > 0,
    errors,
    warnings,
    remainingOriginals,
    remainingReachableOriginals,
    remainingVerifiedOriginals,
  };
}
