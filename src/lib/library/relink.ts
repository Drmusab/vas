import type {
  LibraryWorkspaceDataset,
  RelinkCandidate,
  RelinkClassification,
  RelinkEvaluation,
} from './models.ts';

/**
 * Explainable, deterministic relink candidate classification.
 * Never fabricates numeric confidence, never auto-relinks by filename alone,
 * and never relinks mismatched bytes to an immutable AssetVersion.
 */
export function classifyRelinkCandidate(
  candidate: RelinkCandidate,
  dataset: LibraryWorkspaceDataset,
  peerCandidates: readonly RelinkCandidate[] = [],
): RelinkEvaluation {
  const missingFile = dataset.fileInstances.find((f) => f.id === candidate.missingFileInstanceId);
  const asset = dataset.assets.find((a) => a.id === candidate.assetId);
  const version = dataset.versions.find((v) => v.id === candidate.expectedVersionId);
  const meta = asset ? dataset.metadata.find((m) => m.id === asset.canonicalMetadataId) : undefined;
  const storage = dataset.storageLocations.find((s) => s.id === candidate.storageLocationId);

  const evidence: string[] = [];
  const mismatches: string[] = [];

  if (!missingFile || !asset || !version) {
    return {
      candidate,
      classification: 'rejected-candidate',
      evidence: [],
      mismatches: ['Missing target FileInstance, AssetRecord, or AssetVersion in registry.'],
      versionCompatible: false,
      canConfirmRelink: false,
      requiresNewVersionInstead: false,
    };
  }

  if (candidate.workspaceId !== asset.workspaceId) {
    return {
      candidate,
      classification: 'rejected-candidate',
      evidence: [],
      mismatches: ['Cross-workspace relink candidate rejected.'],
      versionCompatible: false,
      canConfirmRelink: false,
      requiresNewVersionInstead: false,
    };
  }

  if (!storage || storage.connectivity === 'offline') {
    mismatches.push(
      `Candidate storage "${storage?.displayName ?? candidate.storageLocationId}" is currently offline.`,
    );
  }

  const expectedSha = missingFile.sha256 ?? version.contentFingerprint;
  let checksumMatches = false;
  let checksumMismatch = false;

  if (expectedSha && candidate.sha256) {
    if (expectedSha === candidate.sha256) {
      checksumMatches = true;
      evidence.push(
        `SHA-256 fixture matches expected version fingerprint (${expectedSha.slice(0, 12)}…).`,
      );
    } else {
      checksumMismatch = true;
      mismatches.push(
        `SHA-256 mismatch: expected ${expectedSha.slice(0, 12)}…, candidate has ${candidate.sha256.slice(0, 12)}… (immutable version cannot be silently overwritten).`,
      );
    }
  } else {
    evidence.push(
      'No trusted checksum fixture comparison available — manual technical review required.',
    );
  }

  const sizeMatches = candidate.sizeBytes === missingFile.sizeBytes;
  if (sizeMatches) {
    evidence.push(`Exact file size match (${candidate.sizeBytes.toLocaleString()} bytes).`);
  } else {
    mismatches.push(
      `Size differs: expected ${missingFile.sizeBytes.toLocaleString()} B vs candidate ${candidate.sizeBytes.toLocaleString()} B.`,
    );
  }

  const expectedFilename =
    meta?.originalFilename ?? missingFile.relativePath.split('/').pop() ?? '';
  const filenameMatches = expectedFilename.toLowerCase() === candidate.filename.toLowerCase();
  if (filenameMatches) {
    evidence.push(
      `Filename matches ("${candidate.filename}") — filename alone is insufficient for relink.`,
    );
  }

  const expectedFormat =
    version.technicalOverrides?.containerFormat ?? meta?.technical.containerFormat ?? '';
  const formatMatches =
    expectedFormat.length > 0 && expectedFormat.toLowerCase() === candidate.format.toLowerCase();
  if (formatMatches) {
    evidence.push(`Container format matches (${candidate.format}).`);
  } else if (expectedFormat) {
    mismatches.push(`Container format differs (${expectedFormat} vs ${candidate.format}).`);
  }

  const expectedDuration = version.technicalOverrides?.durationSec ?? meta?.technical.durationSec;
  let durationMatches = false;
  if (expectedDuration !== undefined && candidate.durationSec !== undefined) {
    if (Math.abs(expectedDuration - candidate.durationSec) <= 0.5) {
      durationMatches = true;
      evidence.push(`Duration matches (${candidate.durationSec}s).`);
    } else {
      mismatches.push(`Duration differs (${expectedDuration}s vs ${candidate.durationSec}s).`);
    }
  }

  const expectedRes = version.technicalOverrides?.resolution ?? meta?.technical.resolution;
  let resMatches = false;
  if (expectedRes && candidate.resolution) {
    if (expectedRes === candidate.resolution) {
      resMatches = true;
      evidence.push(`Resolution matches (${candidate.resolution}).`);
    } else {
      mismatches.push(`Resolution differs (${expectedRes} vs ${candidate.resolution}).`);
    }
  }

  if (candidate.historicalPathMatch) {
    evidence.push('Candidate path aligns with recorded historical storage location.');
  }

  // Determine classification strictly by rule-based evidence
  let classification: RelinkClassification;
  let versionCompatible: boolean;
  let canConfirmRelink: boolean;
  let requiresNewVersionInstead = false;

  const nonChecksumSignals = [sizeMatches, formatMatches, durationMatches, resMatches].filter(
    Boolean,
  ).length;
  const sameFilenamePeers = peerCandidates.filter(
    (p) =>
      p.id !== candidate.id &&
      p.missingFileInstanceId === candidate.missingFileInstanceId &&
      p.filename.toLowerCase() === candidate.filename.toLowerCase(),
  );

  if (checksumMismatch || (!formatMatches && expectedFormat.length > 0)) {
    classification = 'rejected-candidate';
    versionCompatible = false;
    canConfirmRelink = false;
    requiresNewVersionInstead = checksumMismatch && filenameMatches;
  } else if (checksumMatches && sizeMatches) {
    classification = 'verified-content-match';
    versionCompatible = true;
    canConfirmRelink = Boolean(storage && storage.connectivity === 'online');
  } else if (nonChecksumSignals >= 3 && sameFilenamePeers.length === 0) {
    classification = 'strong-candidate';
    versionCompatible = true;
    canConfirmRelink = Boolean(storage && storage.connectivity === 'online');
  } else if (filenameMatches || nonChecksumSignals >= 1) {
    classification = 'ambiguous-candidate';
    versionCompatible = !checksumMismatch;
    canConfirmRelink = false;
    if (filenameMatches && nonChecksumSignals === 0) {
      mismatches.push(
        'Filename-only match cannot confirm relink without compatible technical metadata or checksum evidence.',
      );
    }
    if (sameFilenamePeers.length > 0) {
      mismatches.push(
        `Multiple candidates share filename "${candidate.filename}"; resolve using checksum or technical metadata.`,
      );
    }
  } else {
    classification = 'rejected-candidate';
    versionCompatible = false;
    canConfirmRelink = false;
  }

  return {
    candidate,
    classification,
    evidence,
    mismatches,
    versionCompatible,
    canConfirmRelink,
    requiresNewVersionInstead,
  };
}
