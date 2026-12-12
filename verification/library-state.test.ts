import test from 'node:test';
import assert from 'node:assert/strict';
import { createLibraryFixtures } from '../src/lib/library/fixtures.ts';
import {
  resolveAssetReference,
  resolveRenditions,
  resolveVersionBinding,
  validateArchiveProposal,
  validateAssetRecord,
  validateFileInstance,
  validateVersionLineage,
} from '../src/lib/library/validators.ts';
import {
  deriveAssetAvailability,
  deriveIntegrityState,
  evaluateStorageResilience,
  formatBytes,
  summarizeStorageLocation,
  validateTransferPlan,
} from '../src/lib/library/storage.ts';
import { evaluateRightsContext, getDefaultRightsContext } from '../src/lib/library/rights.ts';
import {
  calculateDependencyImpact,
  resolveUsageDependencies,
} from '../src/lib/library/dependencies.ts';
import { classifyRelinkCandidate } from '../src/lib/library/relink.ts';
import { classifyDuplicateRelationship } from '../src/lib/library/duplicates.ts';
import { buildIngestPlan } from '../src/lib/library/ingest.ts';
import { buildPortabilityManifest } from '../src/lib/library/portability.ts';
import {
  buildCrossModuleHandoff,
  LIBRARY_REGISTRY_STATS,
  resolveLibrarySkillAdapters,
} from '../src/lib/library/skills.ts';

test('Scenario A & B: Asset identity is independent of paths/names, copies != versions, workspace isolation enforced', () => {
  const ds = createLibraryFixtures();
  const asset = ds.assets.find((a) => a.id === 'ASSET-VID-004827')!;
  assert.equal(validateAssetRecord(asset, ds).valid, true);

  // Multiple physical copies of v3 (NAS + Cloud) belong to one AssetVersion
  const v3Originals = ds.fileInstances.filter(
    (f) => f.owner.kind === 'original' && f.owner.assetVersionId === 'VER-004827-v3',
  );
  assert.equal(v3Originals.length, 2);

  // Renaming displayName preserves canonical Asset ID and Studio usage reference
  asset.displayName = 'City_Skyline_Master_Renamed';
  const resolved = resolveAssetReference(ds, 'climate-doc', 'ASSET-VID-004827', {
    kind: 'pinned',
    assetVersionId: 'VER-004827-v2',
  });
  assert.equal(resolved.valid, true);
  assert.equal(resolved.asset?.id, 'ASSET-VID-004827');
  assert.equal(resolved.version?.versionLabel, 'v2');

  // Cross-workspace resolution is strictly rejected
  const cross = resolveAssetReference(ds, 'tech-edu', 'ASSET-VID-004827');
  assert.equal(cross.valid, false);
  assert.match(cross.error ?? '', /Cross-workspace/);

  // OS-specific path is rejected in canonical FileInstance validation
  const badFile = {
    ...ds.fileInstances[0],
    id: 'FI-BAD-PATH',
    relativePath: 'C:\\raw\\illegal.mov',
  };
  assert.equal(validateFileInstance(badFile, ds).valid, false);
});

test('Scenario C: Version lineage rejects cycles/invalid current, preserves pinned Studio v2 and detects stale renditions', () => {
  const ds = createLibraryFixtures();
  const asset = ds.assets.find((a) => a.id === 'ASSET-VID-004827')!;

  // Valid lineage passes
  assert.equal(validateVersionLineage(asset, ds.versions).valid, true);

  // Cyclic lineage is rejected
  const cyclicVersions = ds.versions.map((v) =>
    v.id === 'VER-004827-v1' ? { ...v, parentVersionId: 'VER-004827-v3' } : v,
  );
  assert.equal(validateVersionLineage(asset, cyclicVersions).valid, false);

  // Invalid currentVersionId is rejected
  assert.equal(
    validateVersionLineage({ ...asset, currentVersionId: 'VER-MISSING' }, ds.versions).valid,
    false,
  );

  // Studio pinned v2 remains v2 while follow-current resolves v3
  const studioUsage = ds.usages.find((u) => u.id === 'USG-001')!;
  const shotUsage = ds.usages.find((u) => u.id === 'USG-003')!;
  assert.equal(
    resolveVersionBinding(asset, studioUsage.versionBinding, ds.versions).version?.versionLabel,
    'v2',
  );
  assert.equal(
    resolveVersionBinding(asset, shotUsage.versionBinding, ds.versions).version?.versionLabel,
    'v3',
  );

  // Diagram_v2.png flags stale v1 thumbnail rendition
  const diagram = ds.assets.find((a) => a.id === 'ASSET-IMG-004829')!;
  const renditions = resolveRenditions(diagram, ds);
  assert.equal(renditions.length, 1);
  assert.equal(renditions[0].staleForCurrentVersion, true);
});

test('Non-destructive Ingest plans enforce Mode A/B/C, duplicate review, capacity, offline destination, mismatch and path rules', () => {
  const ds = createLibraryFixtures();
  const cleanSrc = ds.ingestSources.find((s) => s.id === 'ING-SRC-01')!;
  const dupSrc = ds.ingestSources.find((s) => s.id === 'ING-SRC-DUP')!;
  const mismatchSrc = ds.ingestSources.find((s) => s.id === 'ING-SRC-MISMATCH')!;
  const missingSrc = ds.ingestSources.find((s) => s.id === 'ING-SRC-MISSING')!;
  const oversizedSrc = ds.ingestSources.find((s) => s.id === 'ING-SRC-OVERSIZED')!;
  const badPathSrc = ds.ingestSources.find((s) => s.id === 'ING-SRC-BADPATH')!;

  // Mode C Verified Ingest succeeds on clean source to online NAS
  const okPlan = buildIngestPlan({
    id: 'P-1',
    workspaceId: 'climate-doc',
    source: cleanSrc,
    mode: 'verified-ingest',
    displayName: cleanSrc.displayName,
    targetStorageId: 'st-cl-nas',
    tags: ['Field'],
    licenseDecision: 'cleared-internal',
    duplicateReviewAcknowledged: false,
    dataset: ds,
  });
  assert.equal(okPlan.valid, true);
  assert.equal(okPlan.placementStrategy, 'managed-copy');
  assert.equal(okPlan.verificationRequired, true);

  // Duplicate candidate requires explicit acknowledgment (never auto-merged)
  const dupBlocked = buildIngestPlan({
    id: 'P-2',
    workspaceId: 'climate-doc',
    source: dupSrc,
    mode: 'reference-in-place',
    displayName: dupSrc.displayName,
    targetStorageId: 'st-cl-ssd',
    tags: [],
    licenseDecision: 'unknown',
    duplicateReviewAcknowledged: false,
    dataset: ds,
  });
  assert.equal(dupBlocked.valid, false);
  assert.deepEqual(dupBlocked.matchedExistingAssetIds, ['ASSET-VID-004827', 'ASSET-VID-004839']);

  // Checksum mismatch blocked in Verified Ingest
  const mismatchPlan = buildIngestPlan({
    id: 'P-3',
    workspaceId: 'climate-doc',
    source: mismatchSrc,
    mode: 'verified-ingest',
    displayName: mismatchSrc.displayName,
    targetStorageId: 'st-cl-nas',
    tags: [],
    licenseDecision: 'unknown',
    duplicateReviewAcknowledged: false,
    dataset: ds,
  });
  assert.equal(mismatchPlan.valid, false);
  assert.ok(mismatchPlan.errors.some((e) => e.includes('checksum mismatch')));

  // Offline destination blocked
  const offlinePlan = buildIngestPlan({
    id: 'P-4',
    workspaceId: 'climate-doc',
    source: cleanSrc,
    mode: 'managed-copy',
    displayName: cleanSrc.displayName,
    targetStorageId: 'st-cl-ext',
    tags: [],
    licenseDecision: 'unknown',
    duplicateReviewAcknowledged: false,
    dataset: ds,
  });
  assert.equal(offlinePlan.valid, false);
  assert.ok(offlinePlan.errors.some((e) => e.includes('offline')));

  // Insufficient capacity on Local SSD (2 TB > 1.3 TB remaining)
  const capPlan = buildIngestPlan({
    id: 'P-5',
    workspaceId: 'climate-doc',
    source: oversizedSrc,
    mode: 'managed-copy',
    displayName: oversizedSrc.displayName,
    targetStorageId: 'st-cl-ssd',
    tags: [],
    licenseDecision: 'unknown',
    duplicateReviewAcknowledged: false,
    dataset: ds,
  });
  assert.equal(capPlan.valid, false);
  assert.ok(capPlan.errors.some((e) => e.includes('Insufficient known capacity')));

  // Missing source & bad Windows path blocked
  const missingPlan = buildIngestPlan({
    id: 'P-6',
    workspaceId: 'climate-doc',
    source: missingSrc,
    mode: 'reference-in-place',
    displayName: missingSrc.displayName,
    targetStorageId: 'st-cl-ssd',
    tags: [],
    licenseDecision: 'unknown',
    duplicateReviewAcknowledged: false,
    dataset: ds,
  });
  assert.equal(missingPlan.valid, false);

  const badPathPlan = buildIngestPlan({
    id: 'P-7',
    workspaceId: 'climate-doc',
    source: badPathSrc,
    mode: 'reference-in-place',
    displayName: badPathSrc.displayName,
    targetStorageId: 'st-cl-ssd',
    tags: [],
    licenseDecision: 'unknown',
    duplicateReviewAcknowledged: false,
    dataset: ds,
  });
  assert.equal(badPathPlan.valid, false);

  // Unknown capacity storage warns cleanly without failing math
  const techSrc = ds.ingestSources.find((s) => s.id === 'ING-SRC-TECH-01')!;
  const unknownCapPlan = buildIngestPlan({
    id: 'P-8',
    workspaceId: 'tech-edu',
    source: techSrc,
    mode: 'managed-copy',
    displayName: techSrc.displayName,
    targetStorageId: 'st-tech-cloud',
    tags: [],
    licenseDecision: 'cleared-internal',
    duplicateReviewAcknowledged: false,
    dataset: ds,
  });
  assert.equal(unknownCapPlan.valid, true);
  assert.ok(unknownCapPlan.warnings.some((w) => w.includes('capacity is unknown')));
});

test('Scenario D: Storage Resilience detects proxy-only offline original, unknown capacity, integrity mismatch and blocks last-copy removal', () => {
  const ds = createLibraryFixtures();

  // Archive_12.mp4: offline original + reachable local proxy -> proxy-only-original-unavailable
  const archive12 = ds.assets.find((a) => a.id === 'ASSET-VID-004831')!;
  const resArchive = evaluateStorageResilience(archive12, ds);
  assert.equal(deriveAssetAvailability(archive12, ds), 'offline');
  assert.equal(resArchive.category, 'proxy-only-original-unavailable');
  assert.equal(resArchive.reachableProxyCount, 1);
  assert.equal(resArchive.reachableOriginals, 0);

  // Attempting to remove the last original on Camera_04.mov is BLOCKED
  const cam04 = ds.assets.find((a) => a.id === 'ASSET-VID-004828')!;
  const cam04File = ds.fileInstances.find((f) => f.id === 'FI-004828-v1-ssd')!;
  const blockedRemove = validateTransferPlan({
    id: 'T-1',
    asset: cam04,
    versionId: cam04.currentVersionId,
    fileInstance: cam04File,
    action: 'remove',
    dataset: ds,
  });
  assert.equal(blockedRemove.blocked, true);
  assert.ok(blockedRemove.errors.some((e) => e.includes('Last-Copy Safety')));

  // Removing ONE of two verified online originals on Broll_City_Exterior v3 is allowed
  const broll = ds.assets.find((a) => a.id === 'ASSET-VID-004827')!;
  const brollCloud = ds.fileInstances.find((f) => f.id === 'FI-004827-v3-cloud')!;
  const safeRemove = validateTransferPlan({
    id: 'T-2',
    asset: broll,
    versionId: broll.currentVersionId,
    fileInstance: brollCloud,
    action: 'remove',
    dataset: ds,
  });
  assert.equal(safeRemove.blocked, false);
  assert.equal(safeRemove.remainingReachableOriginals, 1);

  // Unknown capacity storage summarizes cleanly with zero divide-by-zero
  const unknownLoc = ds.storageLocations.find((s) => s.id === 'st-tech-cloud')!;
  const stats = summarizeStorageLocation(unknownLoc, ds);
  assert.equal(stats.hasUnknownCapacity, true);
  assert.equal(stats.usedPercent, undefined);
  assert.equal(formatBytes(undefined), 'Unknown');

  // Corrupt fixture in hist-archive detects integrity-mismatch
  const corruptAsset = ds.assets.find((a) => a.id === 'ASSET-HST-007702')!;
  assert.equal(deriveIntegrityState(corruptAsset, ds), 'mismatch');
  assert.equal(evaluateStorageResilience(corruptAsset, ds).category, 'integrity-mismatch');
});

test('Scenario G: Relink Resolver classifies verified checksum match, rejects filename-only mismatch, and flags ambiguous candidates', () => {
  const ds = createLibraryFixtures();
  const candidates = ds.relinkCandidates.filter((c) => c.workspaceId === 'climate-doc');

  const verified = classifyRelinkCandidate(candidates[0], ds, candidates);
  assert.equal(verified.classification, 'verified-content-match');
  assert.equal(verified.canConfirmRelink, true);

  const mismatch = classifyRelinkCandidate(candidates[1], ds, candidates);
  assert.equal(mismatch.classification, 'rejected-candidate');
  assert.equal(mismatch.canConfirmRelink, false);
  assert.equal(mismatch.requiresNewVersionInstead, true);

  const ambiguous = classifyRelinkCandidate(candidates[2], ds, candidates);
  assert.equal(ambiguous.classification, 'ambiguous-candidate');
  assert.equal(ambiguous.canConfirmRelink, false);
});

test('Scenario E & F: Rights evaluation is strictly contextual and identical checksums with different licenses remain legally separate', () => {
  const ds = createLibraryFixtures();

  // Scenario F: Archive_12.mp4 -> CLEARED_FOR_USE in internal education, RESTRICTED in commercial broadcast
  const internalEval = evaluateRightsContext(
    getDefaultRightsContext('climate-doc', 'proj-edu', 'ASSET-VID-004831', 'VER-004831-v1', {
      intendedUse: 'internal-education',
      platform: 'Internal LMS',
      territory: 'Internal',
      commercialUse: false,
    }),
    ds.licenses,
  );
  assert.equal(internalEval.status, 'CLEARED_FOR_USE');

  const commercialEval = evaluateRightsContext(
    getDefaultRightsContext('climate-doc', 'proj-s01', 'ASSET-VID-004831', 'VER-004831-v1', {
      intendedUse: 'editorial-documentary',
      platform: 'YouTube / Streaming',
      territory: 'Global',
      commercialUse: true,
    }),
    ds.licenses,
  );
  assert.equal(commercialEval.status, 'RESTRICTED');

  // Missing license -> UNKNOWN
  const unknownEval = evaluateRightsContext(
    getDefaultRightsContext('climate-doc', 'proj-s01', 'ASSET-IMG-004833', 'VER-004833-v1'),
    ds.licenses,
  );
  assert.equal(unknownEval.status, 'UNKNOWN');

  // Documented but unresolved -> DOCUMENTED
  const docEval = evaluateRightsContext(
    getDefaultRightsContext('climate-doc', 'proj-s01', 'ASSET-IMG-004836', 'VER-004836-v1'),
    ds.licenses,
  );
  assert.equal(docEval.status, 'DOCUMENTED');

  // Expired license -> EXPIRED
  const expiredEval = evaluateRightsContext(
    getDefaultRightsContext('hist-archive', 'proj-apollo', 'ASSET-HST-007701', 'VER-007701-v1', {
      intendedUse: 'commercial-broadcast',
      platform: 'Streaming',
      territory: 'Worldwide',
      commercialUse: true,
      evaluationDate: '2026-11-24',
    }),
    ds.licenses,
  );
  assert.equal(expiredEval.status, 'EXPIRED');

  // Scenario E: Same SHA-256 on ASSET-VID-004827 vs ASSET-VID-004839 with different licenses
  const dupClass = classifyDuplicateRelationship(
    'ASSET-VID-004827',
    'ASSET-VID-004839',
    ds,
    'FI-004827-v3-nas',
    'FI-004839-v1-nas',
  );
  assert.equal(dupClass.kind, 'independent-licensed-copy');
  assert.equal(dupClass.rightsDiffer, true);
  assert.equal(dupClass.canAutoMerge, false);
  assert.equal(dupClass.canAutoDelete, false);
});

test('Dependency impact, safe archive, Project Portability Manifest, Cross-Module Handoffs and 7 Skills Map descriptors', () => {
  const ds = createLibraryFixtures();

  // Dependency blast radius for current-version change preserves pinned Studio v2 & flags stale Media Intelligence index
  const impact = calculateDependencyImpact('ASSET-VID-004827', 'change-current-version', ds);
  assert.ok(
    impact.pinnedUnaffected.some((u) => u.module === 'Studio' && u.entityId === 'TL-S01-E03'),
  );
  assert.ok(impact.staleIndexReferences.some((u) => u.module === 'Media Intelligence'));
  assert.ok(impact.unknownCoverageWarnings.length >= 1);

  // Broken reference surfaced in tech-edu
  const techDeps = resolveUsageDependencies('ASSET-TEC-009102', ds, 'tech-edu');
  assert.equal(techDeps.brokenCount, 1);

  // Safe archive proposal preserves identity, references, and rights
  const archProp = validateArchiveProposal('ASSET-VID-004827', 'archive', ds);
  assert.equal(archProp.preservesIdentity, true);
  assert.equal(archProp.preservesReferences, true);
  assert.equal(archProp.preservesRights, true);

  // Project Portability Manifest preserves pinned v2, deduplicates files, and flags warnings
  const manifest = buildPortabilityManifest({
    workspaceId: 'climate-doc',
    projectId: 'proj-s01',
    mode: 'originals-required',
    manifestRevision: 'MAN-TEST-1',
    dataset: ds,
  });
  assert.equal(manifest.simulatedManifestOnly, true);
  assert.ok(
    manifest.pinnedReferences.some(
      (p) => p.entityId === 'TL-S01-E03' && p.assetVersionId === 'VER-004827-v2',
    ),
  );
  assert.ok(manifest.requiredVersionIds.includes('VER-004827-v2'));
  assert.ok(manifest.requiredVersionIds.includes('VER-004827-v3'));

  // Proxy-only portability explicitly warns
  const proxyManifest = buildPortabilityManifest({
    workspaceId: 'climate-doc',
    projectId: 'proj-s02',
    mode: 'proxy-only-preview',
    manifestRevision: 'MAN-TEST-2',
    dataset: ds,
  });
  assert.ok(proxyManifest.warnings.some((w) => w.includes('Proxy-only')));

  // Cross-module handoff preview produces Media Intelligence stale-index signal without dispatching
  const broll = ds.assets.find((a) => a.id === 'ASSET-VID-004827')!;
  const miHandoff = buildCrossModuleHandoff({
    id: 'HO-1',
    asset: broll,
    versionId: 'VER-004827-v3',
    targetModule: 'Media Intelligence',
    projectId: 'proj-s01',
    dataset: ds,
  });
  assert.equal(miHandoff.dispatched, false);
  assert.equal(miHandoff.indexStaleSignal, true);

  // All 7 requested Library Skills Map descriptors resolve cleanly and stay non-executable
  assert.equal(LIBRARY_REGISTRY_STATS.totalSkills, 306);
  const adapters = resolveLibrarySkillAdapters();
  assert.equal(adapters.length, 7);
  assert.ok(
    adapters.every(
      (a) => a.executable === false && a.connectionStatus === 'Skill Adapter — Not Connected',
    ),
  );
  assert.ok(adapters.every((a) => a.lifecycleStage !== 'Unmapped'));
});
