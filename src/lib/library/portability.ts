import type {
  ID,
  LibraryWorkspaceDataset,
  PortabilityFileEntry,
  ProjectPortabilityManifest,
} from './models.ts';
import { resolveRenditions, resolveVersionBinding } from './validators.ts';
import { effectiveFileAvailability } from './storage.ts';
import { evaluateRightsContext, getDefaultRightsContext } from './rights.ts';

export function buildPortabilityManifest(params: {
  workspaceId: ID;
  projectId: ID;
  mode: 'originals-required' | 'proxy-only-preview';
  manifestRevision: string;
  dataset: LibraryWorkspaceDataset;
}): ProjectPortabilityManifest {
  const { workspaceId, projectId, mode, manifestRevision, dataset } = params;
  const project = dataset.projects.find((p) => p.id === projectId && p.workspaceId === workspaceId);
  const projectUsages = dataset.usages.filter(
    (u) => u.workspaceId === workspaceId && u.projectId === projectId,
  );

  const requiredAssetIds = new Set<ID>();
  const requiredVersionIds = new Set<ID>();
  const pinnedReferences: ProjectPortabilityManifest['pinnedReferences'] = [];
  const unresolvedReferences: ProjectPortabilityManifest['unresolvedReferences'] = [];
  const missingFiles: ProjectPortabilityManifest['missingFiles'] = [];
  const offlineFiles: ProjectPortabilityManifest['offlineFiles'] = [];
  const rightsRestrictions: ProjectPortabilityManifest['rightsRestrictions'] = [];
  const nonPortableItems: ProjectPortabilityManifest['nonPortableItems'] = [];
  const renditionRefs: ProjectPortabilityManifest['renditionRefs'] = [];
  const warnings: string[] = [];

  if (mode === 'proxy-only-preview') {
    warnings.push(
      'Proxy-only preparation selected: proxies are review renditions only and cannot be used for final mastering/rendering without originals.',
    );
  }

  // Key physical files by storage+path+sha256 so shared physical copies deduplicate safely
  // while keeping logical asset IDs & version IDs distinct!
  const fileMap = new Map<string, PortabilityFileEntry>();
  const checkedRightsAssets = new Set<ID>();
  const addedRenditions = new Set<ID>();

  for (const usage of projectUsages) {
    if (usage.brokenReason) {
      unresolvedReferences.push({
        usageId: usage.id,
        module: usage.module,
        entityId: usage.entityId,
        reason: usage.brokenReason,
      });
      continue;
    }

    const asset = dataset.assets.find(
      (a) => a.id === usage.assetId && a.workspaceId === workspaceId,
    );
    if (!asset) {
      unresolvedReferences.push({
        usageId: usage.id,
        module: usage.module,
        entityId: usage.entityId,
        reason: `Referenced asset "${usage.assetId}" not found in workspace "${workspaceId}".`,
      });
      continue;
    }

    const resolvedVersion = resolveVersionBinding(asset, usage.versionBinding, dataset.versions);
    if (!resolvedVersion.valid || !resolvedVersion.version) {
      unresolvedReferences.push({
        usageId: usage.id,
        module: usage.module,
        entityId: usage.entityId,
        reason: resolvedVersion.reason ?? 'Invalid version binding.',
      });
      continue;
    }

    const version = resolvedVersion.version;
    requiredAssetIds.add(asset.id);
    requiredVersionIds.add(version.id);

    if (usage.versionBinding.kind === 'pinned') {
      pinnedReferences.push({
        usageId: usage.id,
        module: usage.module,
        entityId: usage.entityId,
        assetId: asset.id,
        assetVersionId: version.id,
      });
    }

    // Evaluate contextual rights once per required asset/version
    const rightsKey = `${asset.id}:${version.id}`;
    if (!checkedRightsAssets.has(rightsKey)) {
      checkedRightsAssets.add(rightsKey);
      const provenance = dataset.provenances.find((p) => p.assetId === asset.id);
      const evalCtx = getDefaultRightsContext(workspaceId, projectId, asset.id, version.id, {
        intendedUse: project?.intendedUse ?? 'editorial-documentary',
        platform: project?.platform ?? 'YouTube / Streaming',
        territory: project?.territory ?? 'Global',
        commercialUse: project?.commercialUse ?? true,
      });
      const rightsEval = evaluateRightsContext(evalCtx, dataset.licenses, provenance);
      if (rightsEval.status !== 'CLEARED_FOR_USE') {
        rightsRestrictions.push({
          assetId: asset.id,
          displayName: asset.displayName,
          status: rightsEval.status,
          reasons: rightsEval.reasons,
        });
        if (rightsEval.status === 'RESTRICTED' || rightsEval.status === 'EXPIRED') {
          nonPortableItems.push({
            assetId: asset.id,
            displayName: asset.displayName,
            reason: `Redistribution restricted (${rightsEval.status}): ${rightsEval.reasons[0] ?? 'check license'}`,
          });
        }
      }
    }

    // Gather rendition refs for this required version
    const versionRenditions = resolveRenditions(asset, dataset, version.id);
    for (const r of versionRenditions) {
      if (!addedRenditions.has(r.rendition.id)) {
        addedRenditions.add(r.rendition.id);
        renditionRefs.push({
          renditionId: r.rendition.id,
          sourceVersionId: r.rendition.sourceVersionId,
          kind: r.rendition.kind,
          available: r.reachable,
        });
      }
    }

    // Collect physical files (originals for originals-required, or proxies for proxy-only-preview)
    const candidateFiles =
      mode === 'proxy-only-preview'
        ? versionRenditions
            .filter((r) => r.rendition.kind === 'proxy')
            .flatMap((r) => r.files.map((f) => ({ file: f, isRendition: true })))
        : dataset.fileInstances
            .filter((f) => f.owner.kind === 'original' && f.owner.assetVersionId === version.id)
            .map((f) => ({ file: f, isRendition: false }));

    if (candidateFiles.length === 0) {
      nonPortableItems.push({
        assetId: asset.id,
        displayName: asset.displayName,
        reason:
          mode === 'proxy-only-preview'
            ? `No proxy rendition registered for version "${version.versionLabel}".`
            : `No original File Instance registered for version "${version.versionLabel}".`,
      });
      continue;
    }

    // Choose best reachable copy first, otherwise record missing/offline
    const evaluated = candidateFiles.map(({ file, isRendition }) => {
      const storage = dataset.storageLocations.find((s) => s.id === file.storageLocationId);
      const eff = effectiveFileAvailability(file, storage);
      return { file, isRendition, storage, eff };
    });

    const onlineValid = evaluated.find(
      (e) => e.eff === 'online' && e.file.integrityState !== 'mismatch',
    );
    const chosen = onlineValid ?? evaluated[0];

    if (chosen.eff === 'missing') {
      if (!missingFiles.some((m) => m.fileInstanceId === chosen.file.id)) {
        missingFiles.push({
          assetId: asset.id,
          versionId: version.id,
          fileInstanceId: chosen.file.id,
          relativePath: chosen.file.relativePath,
        });
      }
      nonPortableItems.push({
        assetId: asset.id,
        displayName: asset.displayName,
        reason: `Required file missing (${chosen.file.relativePath}).`,
      });
    } else if (chosen.eff === 'offline') {
      if (!offlineFiles.some((o) => o.fileInstanceId === chosen.file.id)) {
        offlineFiles.push({
          assetId: asset.id,
          versionId: version.id,
          fileInstanceId: chosen.file.id,
          storageName: chosen.storage?.displayName ?? chosen.file.storageLocationId,
        });
      }
      nonPortableItems.push({
        assetId: asset.id,
        displayName: asset.displayName,
        reason: `Required storage offline (${chosen.storage?.displayName ?? chosen.file.storageLocationId}).`,
      });
    } else if (chosen.eff === 'corrupt' || chosen.file.integrityState === 'mismatch') {
      nonPortableItems.push({
        assetId: asset.id,
        displayName: asset.displayName,
        reason: `Integrity mismatch / corrupt file (${chosen.file.relativePath}).`,
      });
    }

    // Deduplicate physical transfer entry safely by storage + path (or sha256 when online on same storage)
    const dedupKey = `${chosen.file.storageLocationId}::${chosen.file.relativePath}::${chosen.file.sha256 ?? chosen.file.id}`;
    const existing = fileMap.get(dedupKey);
    if (existing) {
      if (!existing.referencedByAssetIds.includes(asset.id)) {
        existing.referencedByAssetIds.push(asset.id);
      }
      if (!existing.referencedByVersionIds.includes(version.id)) {
        existing.referencedByVersionIds.push(version.id);
      }
    } else {
      fileMap.set(dedupKey, {
        fileInstanceId: chosen.file.id,
        storageLocationId: chosen.file.storageLocationId,
        relativePath: chosen.file.relativePath,
        sizeBytes: chosen.file.sizeBytes,
        sha256: chosen.file.sha256,
        availability: chosen.eff,
        integrityState: chosen.file.integrityState,
        isRendition: chosen.isRendition,
        referencedByAssetIds: [asset.id],
        referencedByVersionIds: [version.id],
      });
    }
  }

  const deduplicatedFiles = [...fileMap.values()];
  const estimatedKnownTransferBytes = deduplicatedFiles.reduce(
    (sum, f) => sum + (Number.isFinite(f.sizeBytes) && f.sizeBytes > 0 ? f.sizeBytes : 0),
    0,
  );
  const unknownSizeCount = deduplicatedFiles.filter(
    (f) => !Number.isFinite(f.sizeBytes) || f.sizeBytes <= 0,
  ).length;

  if (missingFiles.length > 0) {
    warnings.push(`${missingFiles.length} required file(s) are missing and must be relinked.`);
  }
  if (offlineFiles.length > 0) {
    warnings.push(`${offlineFiles.length} required file(s) reside on offline storage.`);
  }
  if (rightsRestrictions.length > 0) {
    warnings.push(
      `${rightsRestrictions.length} asset(s) have non-cleared rights status; verify redistribution permissions before transfer.`,
    );
  }
  if (unresolvedReferences.length > 0) {
    warnings.push(
      `${unresolvedReferences.length} downstream reference(s) are broken or unresolved.`,
    );
  }

  return {
    schemaVersion: '1.0',
    manifestRevision,
    generatedAt: '2026-11-24T17:40:00Z',
    simulatedManifestOnly: true,
    notPackedOrTransferredNotice:
      'Portability Manifest Preview Only — no media files were copied, packed, backed up, or transferred.',
    workspaceId,
    projectId,
    projectName: project?.name ?? projectId,
    mode,
    requiredAssetIds: [...requiredAssetIds],
    requiredVersionIds: [...requiredVersionIds],
    pinnedReferences,
    deduplicatedFiles,
    renditionRefs,
    missingFiles,
    offlineFiles,
    rightsRestrictions,
    nonPortableItems,
    unresolvedReferences,
    estimatedKnownTransferBytes,
    unknownSizeCount,
    warnings,
  };
}
