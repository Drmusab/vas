import type {
  ArchiveProposal,
  AssetRecord,
  AssetRendition,
  AssetUsageReference,
  AssetVersion,
  FileInstance,
  ID,
  LibraryWorkspaceDataset,
  VersionBinding,
} from './models.ts';
import { calculateDependencyImpact } from './dependencies.ts';

export interface ValidationOutcome {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface ResolvedAssetReference {
  valid: boolean;
  asset?: AssetRecord;
  version?: AssetVersion;
  error?: string;
}

export function resolveVersionBinding(
  asset: AssetRecord,
  binding: VersionBinding,
  versions: readonly AssetVersion[],
): { version?: AssetVersion; isCurrent: boolean; valid: boolean; reason?: string } {
  const targetVersionId =
    binding.kind === 'pinned' ? binding.assetVersionId : asset.currentVersionId;
  const version = versions.find((v) => v.id === targetVersionId && v.assetId === asset.id);
  if (!version) {
    return {
      valid: false,
      isCurrent: false,
      reason: `Referenced version "${targetVersionId}" does not exist on asset "${asset.id}".`,
    };
  }
  return {
    version,
    isCurrent: version.id === asset.currentVersionId,
    valid: true,
  };
}

export function resolveAssetReference(
  dataset: LibraryWorkspaceDataset,
  workspaceId: ID,
  assetId: ID,
  binding: VersionBinding = { kind: 'follow-current' },
): ResolvedAssetReference {
  const asset = dataset.assets.find((a) => a.id === assetId);
  if (!asset) {
    return { valid: false, error: `Asset "${assetId}" was not found in the Library registry.` };
  }
  if (asset.workspaceId !== workspaceId) {
    return {
      valid: false,
      error: `Cross-workspace access blocked: asset "${assetId}" belongs to workspace "${asset.workspaceId}", not "${workspaceId}".`,
    };
  }
  const versionRes = resolveVersionBinding(asset, binding, dataset.versions);
  if (!versionRes.valid || !versionRes.version) {
    return { valid: false, asset, error: versionRes.reason };
  }
  return { valid: true, asset, version: versionRes.version };
}

export function validateVersionLineage(
  asset: AssetRecord,
  versions: readonly AssetVersion[],
): ValidationOutcome {
  const errors: string[] = [];
  const warnings: string[] = [];
  const assetVersions = versions.filter((v) => v.assetId === asset.id);
  if (assetVersions.length === 0) {
    errors.push(`Asset "${asset.id}" has no registered AssetVersion records.`);
    return { valid: false, errors, warnings };
  }

  const byId = new Map<ID, AssetVersion>();
  for (const v of assetVersions) {
    if (byId.has(v.id)) {
      errors.push(`Duplicate AssetVersion ID "${v.id}" on asset "${asset.id}".`);
    }
    byId.set(v.id, v);
  }

  if (!byId.has(asset.currentVersionId)) {
    errors.push(
      `Current version "${asset.currentVersionId}" does not exist on asset "${asset.id}".`,
    );
  }

  for (const v of assetVersions) {
    if (v.parentVersionId && !byId.has(v.parentVersionId)) {
      errors.push(
        `Version "${v.id}" references missing or foreign parentVersionId "${v.parentVersionId}".`,
      );
    }
    // Cycle detection
    const seen = new Set<ID>([v.id]);
    let cursor = v.parentVersionId;
    while (cursor) {
      if (seen.has(cursor)) {
        errors.push(
          `Cyclic version lineage detected involving version "${v.id}" on "${asset.id}".`,
        );
        break;
      }
      seen.add(cursor);
      cursor = byId.get(cursor)?.parentVersionId;
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function validateAssetRecord(
  asset: AssetRecord,
  dataset: LibraryWorkspaceDataset,
): ValidationOutcome {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!asset.id.trim()) errors.push('Asset ID is required.');
  if (!asset.workspaceId.trim()) errors.push('Asset workspaceId is required.');
  if (!asset.displayName.trim()) errors.push(`Asset "${asset.id}" requires a displayName.`);

  const meta = dataset.metadata.find((m) => m.id === asset.canonicalMetadataId);
  if (!meta || meta.assetId !== asset.id) {
    errors.push(
      `Canonical metadata "${asset.canonicalMetadataId}" is missing or mismatched for "${asset.id}".`,
    );
  }

  const lineage = validateVersionLineage(asset, dataset.versions);
  errors.push(...lineage.errors);
  warnings.push(...lineage.warnings);

  const assetVersionIds = new Set(
    dataset.versions.filter((v) => v.assetId === asset.id).map((v) => v.id),
  );
  const currentRenditions = dataset.renditions.filter((r) =>
    assetVersionIds.has(r.sourceVersionId),
  );
  for (const r of currentRenditions) {
    if (r.sourceVersionId !== asset.currentVersionId) {
      warnings.push(
        `Rendition "${r.id}" (${r.kind}) targets historical version "${r.sourceVersionId}" rather than current "${asset.currentVersionId}".`,
      );
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function validateFileInstance(
  file: FileInstance,
  dataset: LibraryWorkspaceDataset,
): ValidationOutcome {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!file.id.trim()) errors.push('FileInstance ID is required.');
  if (!file.relativePath.trim()) errors.push(`FileInstance "${file.id}" requires a relativePath.`);
  if (file.relativePath.includes('..') || /^[a-zA-Z]:\\/.test(file.relativePath)) {
    errors.push(
      `FileInstance "${file.id}" must use platform-neutral relativePath (got "${file.relativePath}").`,
    );
  }
  if (!Number.isFinite(file.sizeBytes) || file.sizeBytes < 0) {
    errors.push(`FileInstance "${file.id}" has invalid sizeBytes.`);
  }

  const storage = dataset.storageLocations.find((s) => s.id === file.storageLocationId);
  if (!storage) {
    errors.push(
      `FileInstance "${file.id}" references unknown storageLocationId "${file.storageLocationId}".`,
    );
  }

  let ownerWorkspaceId: ID | undefined;
  if (file.owner.kind === 'original') {
    const { assetVersionId } = file.owner;
    const version = dataset.versions.find((v) => v.id === assetVersionId);
    if (!version) {
      errors.push(
        `Original FileInstance "${file.id}" references missing AssetVersion "${assetVersionId}".`,
      );
    } else {
      ownerWorkspaceId = dataset.assets.find((a) => a.id === version.assetId)?.workspaceId;
    }
  } else {
    const { renditionId } = file.owner;
    const rendition = dataset.renditions.find((r) => r.id === renditionId);
    if (!rendition) {
      errors.push(
        `Rendition FileInstance "${file.id}" references orphaned rendition "${renditionId}".`,
      );
    } else {
      const version = dataset.versions.find((v) => v.id === rendition.sourceVersionId);
      if (!version) {
        errors.push(
          `Rendition "${rendition.id}" references missing version "${rendition.sourceVersionId}".`,
        );
      } else {
        ownerWorkspaceId = dataset.assets.find((a) => a.id === version.assetId)?.workspaceId;
      }
    }
  }

  if (storage && ownerWorkspaceId && storage.workspaceId !== ownerWorkspaceId) {
    errors.push(
      `Workspace boundary violation: FileInstance "${file.id}" uses storage "${storage.id}" from workspace "${storage.workspaceId}" for an asset in "${ownerWorkspaceId}".`,
    );
  }

  if (file.availability === 'offline' && file.integrityState === 'verified') {
    warnings.push(
      `FileInstance "${file.id}" was verified previously, but its storage is currently offline and unreachable.`,
    );
  }

  return { valid: errors.length === 0, errors, warnings };
}

export interface ResolvedRenditionInfo {
  rendition: AssetRendition;
  files: FileInstance[];
  isCurrentVersion: boolean;
  staleForCurrentVersion: boolean;
  reachable: boolean;
}

export function resolveRenditions(
  asset: AssetRecord,
  dataset: LibraryWorkspaceDataset,
  versionId?: ID,
): ResolvedRenditionInfo[] {
  const assetVersionIds = new Set(
    dataset.versions.filter((v) => v.assetId === asset.id).map((v) => v.id),
  );
  const matching = dataset.renditions.filter((r) =>
    versionId ? r.sourceVersionId === versionId : assetVersionIds.has(r.sourceVersionId),
  );
  return matching.map((rendition) => {
    const files = dataset.fileInstances.filter(
      (f) => f.owner.kind === 'rendition' && f.owner.renditionId === rendition.id,
    );
    const reachable = files.some((f) => {
      const storage = dataset.storageLocations.find((s) => s.id === f.storageLocationId);
      return f.availability === 'online' && storage?.connectivity === 'online';
    });
    const isCurrentVersion = rendition.sourceVersionId === asset.currentVersionId;
    return {
      rendition,
      files,
      isCurrentVersion,
      staleForCurrentVersion: !isCurrentVersion,
      reachable,
    };
  });
}

export function getOriginalFilesForVersion(
  versionId: ID,
  dataset: LibraryWorkspaceDataset,
): FileInstance[] {
  return dataset.fileInstances.filter(
    (f) => f.owner.kind === 'original' && f.owner.assetVersionId === versionId,
  );
}

export function getOriginalFilesForAsset(
  assetId: ID,
  dataset: LibraryWorkspaceDataset,
): FileInstance[] {
  const versionIds = new Set(
    dataset.versions.filter((v) => v.assetId === assetId).map((v) => v.id),
  );
  return dataset.fileInstances.filter(
    (f) => f.owner.kind === 'original' && versionIds.has(f.owner.assetVersionId),
  );
}

export function getUsageReferencesForAsset(
  assetId: ID,
  dataset: LibraryWorkspaceDataset,
): AssetUsageReference[] {
  const asset = dataset.assets.find((a) => a.id === assetId);
  if (!asset) return [];
  return dataset.usages.filter((u) => u.assetId === assetId && u.workspaceId === asset.workspaceId);
}

export function validateArchiveProposal(
  assetId: ID,
  action: 'archive' | 'retire' | 'restore',
  dataset: LibraryWorkspaceDataset,
): ArchiveProposal {
  const asset = dataset.assets.find((a) => a.id === assetId);
  const impact = calculateDependencyImpact(
    assetId,
    action === 'retire' ? 'retire' : 'archive',
    dataset,
  );
  const warnings: string[] = [];

  if (!asset) {
    return {
      assetId,
      action,
      valid: false,
      warnings: [`Asset "${assetId}" was not found.`],
      impact,
      preservesIdentity: true,
      preservesReferences: true,
      preservesRights: true,
    };
  }

  if (action === 'archive' && asset.lifecycleState === 'archived') {
    warnings.push('Asset is already archived.');
  }
  if (action === 'retire' && asset.lifecycleState === 'retired') {
    warnings.push('Asset is already marked retired.');
  }
  if (action === 'restore' && asset.lifecycleState === 'active') {
    warnings.push('Asset is already active.');
  }
  if (impact.directlyAffected.length > 0 && action !== 'restore') {
    warnings.push(
      `${impact.directlyAffected.length} downstream reference(s) will remain intact and inspectable; canonical identity, versions and rights records are preserved.`,
    );
  }
  if (impact.affectedStudioReferences.length > 0 && action !== 'restore') {
    warnings.push(
      `Studio references (${impact.affectedStudioReferences.length}) stay linked non-destructively; no Studio timeline clips are deleted.`,
    );
  }

  return {
    assetId,
    action,
    valid: true,
    warnings,
    impact,
    preservesIdentity: true,
    preservesReferences: true,
    preservesRights: true,
  };
}
