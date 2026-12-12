import type {
  AssetUsageReference,
  DependencyImpactReport,
  ID,
  LibraryWorkspaceDataset,
} from './models.ts';

export function resolveUsageDependencies(
  assetId: ID,
  dataset: LibraryWorkspaceDataset,
  workspaceId?: ID,
): {
  usages: AssetUsageReference[];
  pinnedCount: number;
  followCurrentCount: number;
  brokenCount: number;
  studioCount: number;
  indexCount: number;
  projectIds: ID[];
  hasIncompleteCoverageNotice: boolean;
} {
  const asset = dataset.assets.find((a) => a.id === assetId);
  if (!asset || (workspaceId && asset.workspaceId !== workspaceId)) {
    return {
      usages: [],
      pinnedCount: 0,
      followCurrentCount: 0,
      brokenCount: 0,
      studioCount: 0,
      indexCount: 0,
      projectIds: [],
      hasIncompleteCoverageNotice: true,
    };
  }

  const usages = dataset.usages.filter(
    (u) => u.assetId === asset.id && u.workspaceId === asset.workspaceId,
  );
  const pinnedCount = usages.filter((u) => u.versionBinding.kind === 'pinned').length;
  const followCurrentCount = usages.filter(
    (u) => u.versionBinding.kind === 'follow-current',
  ).length;
  const brokenCount = usages.filter((u) => Boolean(u.brokenReason)).length;
  const studioCount = usages.filter((u) => u.module === 'Studio').length;
  const indexCount = usages.filter((u) => u.module === 'Media Intelligence').length;
  const projectIds = [...new Set(usages.map((u) => u.projectId))];

  return {
    usages,
    pinnedCount,
    followCurrentCount,
    brokenCount,
    studioCount,
    indexCount,
    projectIds,
    hasIncompleteCoverageNotice: true, // Frontend fixture graph never guarantees external / unmounted module coverage
  };
}

export function calculateDependencyImpact(
  assetId: ID,
  operation: DependencyImpactReport['operation'],
  dataset: LibraryWorkspaceDataset,
): DependencyImpactReport {
  const asset = dataset.assets.find((a) => a.id === assetId);
  if (!asset) {
    return {
      assetId,
      operation,
      directlyAffected: [],
      transitiveAffectedIds: [],
      pinnedUnaffected: [],
      needsReResolution: [],
      brokenReferences: [],
      staleIndexReferences: [],
      rightsReevaluationRequired: [],
      affectedStudioReferences: [],
      requiredConfirmations: ['Asset record was not found in the active Library registry.'],
      unknownCoverageWarnings: ['Dependency graph could not be evaluated for a missing asset.'],
      safeToProceed: false,
    };
  }

  const usages = dataset.usages.filter(
    (u) => u.assetId === asset.id && u.workspaceId === asset.workspaceId,
  );
  const brokenReferences = usages.filter((u) => Boolean(u.brokenReason));
  const transitiveAffectedIds = [...new Set(usages.flatMap((u) => u.transitiveConsumerIds ?? []))];

  const directlyAffected: AssetUsageReference[] = [];
  const pinnedUnaffected: AssetUsageReference[] = [];
  const needsReResolution: AssetUsageReference[] = [];
  const staleIndexReferences: AssetUsageReference[] = [];
  const rightsReevaluationRequired: AssetUsageReference[] = [];
  const affectedStudioReferences: AssetUsageReference[] = [];
  const requiredConfirmations: string[] = [];

  for (const usage of usages) {
    const isPinned = usage.versionBinding.kind === 'pinned';
    const isIndex = usage.module === 'Media Intelligence' || usage.category === 'derived-index';
    const isStudio = usage.module === 'Studio';

    if (operation === 'change-current-version' || operation === 'replace-media') {
      if (isPinned) {
        pinnedUnaffected.push(usage);
      } else {
        directlyAffected.push(usage);
        needsReResolution.push(usage);
      }
      if (isIndex) {
        staleIndexReferences.push(usage);
      }
      if (isStudio && !isPinned) {
        affectedStudioReferences.push(usage);
      }
    } else if (operation === 'change-rights') {
      directlyAffected.push(usage);
      rightsReevaluationRequired.push(usage);
      if (isStudio) affectedStudioReferences.push(usage);
    } else if (operation === 'remove-file' || operation === 'move-file') {
      directlyAffected.push(usage);
      if (isStudio) affectedStudioReferences.push(usage);
      if (isIndex) staleIndexReferences.push(usage);
    } else if (operation === 'remove-rendition') {
      if (usage.category === 'rendition' || isStudio) {
        directlyAffected.push(usage);
        if (isStudio) affectedStudioReferences.push(usage);
      } else {
        pinnedUnaffected.push(usage);
      }
    } else if (operation === 'archive' || operation === 'retire') {
      directlyAffected.push(usage);
      if (isStudio) affectedStudioReferences.push(usage);
    } else if (operation === 'relink') {
      directlyAffected.push(usage);
      needsReResolution.push(usage);
      if (isStudio) affectedStudioReferences.push(usage);
      if (isIndex) staleIndexReferences.push(usage);
    }
  }

  if (needsReResolution.length > 0) {
    requiredConfirmations.push(
      `Confirm ${needsReResolution.length} follow-current / relinked reference(s) for downstream review.`,
    );
  }
  if (staleIndexReferences.length > 0) {
    requiredConfirmations.push(
      `Media Intelligence index (${staleIndexReferences.map((u) => u.entityId).join(', ')}) will require a re-index signal (Library does not execute indexing).`,
    );
  }
  if (affectedStudioReferences.length > 0) {
    requiredConfirmations.push(
      `Studio references (${affectedStudioReferences.map((u) => u.entityId).join(', ')}) will not be mutated automatically; prepare a handoff preview.`,
    );
  }
  if (rightsReevaluationRequired.length > 0) {
    requiredConfirmations.push(
      `Re-evaluate contextual rights across ${rightsReevaluationRequired.length} active consumer reference(s).`,
    );
  }
  if (brokenReferences.length > 0) {
    requiredConfirmations.push(
      `${brokenReferences.length} existing broken reference(s) require manual resolution in their owning module.`,
    );
  }

  const unknownCoverageWarnings = [
    'Dependency coverage reflects local frontend fixture links only; unmounted or external NLE/export projects cannot be scanned from the browser.',
  ];

  return {
    assetId: asset.id,
    operation,
    directlyAffected,
    transitiveAffectedIds,
    pinnedUnaffected,
    needsReResolution,
    brokenReferences,
    staleIndexReferences,
    rightsReevaluationRequired,
    affectedStudioReferences,
    requiredConfirmations,
    unknownCoverageWarnings,
    safeToProceed: operation !== 'remove-file' || brokenReferences.length === 0,
  };
}
