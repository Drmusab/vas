import type {
  DuplicateRelationKind,
  DuplicateRelationship,
  ID,
  LibraryWorkspaceDataset,
} from './models.ts';

export interface DuplicateClassificationResult {
  kind: DuplicateRelationKind;
  rightsDiffer: boolean;
  canAutoMerge: false;
  canAutoDelete: false;
  evidence: string[];
  guidance: string;
}

function licenseSignature(assetId: ID, dataset: LibraryWorkspaceDataset): string {
  const records = dataset.licenses
    .filter((l) => l.assetId === assetId)
    .map(
      (l) =>
        `${l.licenseType}|${l.provenanceSource}|${l.allowedScopes.join(',')}|${l.expiresAt ?? 'none'}`,
    )
    .toSorted();
  return records.join(';;');
}

/**
 * Classifies the relationship between two assets or FileInstances.
 * Never authorizes automatic merging or deletion; preserves separate legal records when rights differ.
 */
export function classifyDuplicateRelationship(
  assetAId: ID,
  assetBId: ID,
  dataset: LibraryWorkspaceDataset,
  fileAId?: ID,
  fileBId?: ID,
  heuristicNote?: string,
): DuplicateClassificationResult {
  const assetA = dataset.assets.find((a) => a.id === assetAId);
  const assetB = dataset.assets.find((a) => a.id === assetBId);
  const fileA = fileAId ? dataset.fileInstances.find((f) => f.id === fileAId) : undefined;
  const fileB = fileBId ? dataset.fileInstances.find((f) => f.id === fileBId) : undefined;

  const evidence: string[] = [];

  if (!assetA || !assetB) {
    return {
      kind: 'near-duplicate',
      rightsDiffer: true,
      canAutoMerge: false,
      canAutoDelete: false,
      evidence: ['One or both referenced assets could not be resolved in local fixtures.'],
      guidance: 'Defer review until both canonical assets are available.',
    };
  }

  if (assetA.id === assetB.id) {
    const versionA = fileA?.owner.kind === 'original' ? fileA.owner.assetVersionId : undefined;
    const versionB = fileB?.owner.kind === 'original' ? fileB.owner.assetVersionId : undefined;

    if (versionA && versionB && versionA !== versionB) {
      evidence.push(
        `Files belong to distinct versions (${versionA} vs ${versionB}) of "${assetA.id}".`,
      );
      return {
        kind: 'different-version',
        rightsDiffer: false,
        canAutoMerge: false,
        canAutoDelete: false,
        evidence,
        guidance:
          'Preserve distinct historical versions; do not treat versions as redundant copies.',
      };
    }

    evidence.push(`Files belong to the same logical asset "${assetA.id}".`);
    return {
      kind: 'same-logical-asset',
      rightsDiffer: false,
      canAutoMerge: false,
      canAutoDelete: false,
      evidence,
      guidance:
        'Multiple File Instances or renditions under one AssetRecord — review storage resilience before proposing copy cleanup.',
    };
  }

  const sigA = licenseSignature(assetA.id, dataset);
  const sigB = licenseSignature(assetB.id, dataset);
  const rightsDiffer = sigA !== sigB;

  const shaA =
    fileA?.sha256 ??
    dataset.versions.find((v) => v.id === assetA.currentVersionId)?.contentFingerprint;
  const shaB =
    fileB?.sha256 ??
    dataset.versions.find((v) => v.id === assetB.currentVersionId)?.contentFingerprint;

  const sameBytes = Boolean(shaA && shaB && shaA === shaB);
  if (sameBytes) {
    evidence.push(`Identical SHA-256 content fixture (${shaA!.slice(0, 12)}…).`);
  }

  if (sameBytes && rightsDiffer) {
    evidence.push(
      'Distinct license/provenance records detected across the two assets; content equality does not establish rights equality.',
    );
    return {
      kind: 'independent-licensed-copy',
      rightsDiffer: true,
      canAutoMerge: false,
      canAutoDelete: false,
      evidence,
      guidance:
        'Preserve separate legal Asset Records. Never merge automatically based on matching checksums.',
    };
  }

  if (sameBytes) {
    evidence.push('Matching content bytes with compatible license metadata.');
    return {
      kind: 'exact-duplicate',
      rightsDiffer: false,
      canAutoMerge: false,
      canAutoDelete: false,
      evidence,
      guidance:
        'Review dependencies and rights before proposing redundant physical copy removal; never auto-delete.',
    };
  }

  evidence.push(
    heuristicNote ??
      'Metadata/filename similarity flagged by local fixture heuristic (no real perceptual similarity model executed).',
  );
  return {
    kind: 'near-duplicate',
    rightsDiffer,
    canAutoMerge: false,
    canAutoDelete: false,
    evidence,
    guidance:
      'Inspect technical metadata and visual previews manually before choosing a disposition.',
  };
}

export function resolveDuplicateWithMetadata(
  rel: DuplicateRelationship,
  dataset: LibraryWorkspaceDataset,
) {
  const assetA = dataset.assets.find((a) => a.id === rel.assetAId);
  const assetB = dataset.assets.find((a) => a.id === rel.assetBId);
  const classification = classifyDuplicateRelationship(
    rel.assetAId,
    rel.assetBId,
    dataset,
    rel.fileInstanceAId,
    rel.fileInstanceBId,
    rel.heuristicNote,
  );
  return {
    relationship: rel,
    assetA,
    assetB,
    classification,
  };
}
