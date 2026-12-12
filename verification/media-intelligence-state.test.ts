import test from 'node:test';
import assert from 'node:assert/strict';
import { createMediaIntelligenceFixtures } from '../src/lib/media-intelligence/fixtures.ts';
import { createDefaultFilters, evaluateFilterAst } from '../src/lib/media-intelligence/filters.ts';
import {
  searchMedia,
  resolveSearchHit,
  sortMediaResults,
  getObservationsForAsset,
} from '../src/lib/media-intelligence/search.ts';
import {
  validateFilterAst,
  validateMediaSegment,
  MAX_FILTER_AST_DEPTH,
} from '../src/lib/media-intelligence/validators.ts';
import {
  clampSeekMs,
  clampZoom,
  computeTrackLayouts,
  formatTimecode,
  getContextWindow,
} from '../src/lib/media-intelligence/temporal.ts';
import {
  compareSnapshotToLive,
  createCollectionSnapshot,
  evaluateSmartCollection,
} from '../src/lib/media-intelligence/collections.ts';
import {
  checkIndexFreshness,
  diagnoseEmptyResults,
  summarizeIndexHealth,
} from '../src/lib/media-intelligence/indexHealth.ts';
import {
  buildHandoffPreview,
  eligibleHandoffTargets,
} from '../src/lib/media-intelligence/handoffs.ts';
import {
  resolveMediaSkillAdapters,
  SKILLS_REGISTRY_STATS,
} from '../src/lib/media-intelligence/skills.ts';
import type { FilterGroup, MediaSearchHit } from '../src/lib/media-intelligence/models.ts';

test('deterministic search supports exact, multi-token, bilingual Arabic/English, modality filtering, stable sorting and workspace isolation', () => {
  const dataset = createMediaIntelligenceFixtures();

  const glacierHits = searchMedia(dataset, 'climate-doc', 'glacier melt');
  assert.ok(glacierHits.length >= 1);
  assert.equal(glacierHits[0].target.kind, 'segment');
  assert.equal(glacierHits[0].target.segment.assetId, 'ASSET-CLL-000347');
  assert.ok(
    glacierHits.every(
      (h) =>
        (h.target.kind === 'asset' ? h.target.workspaceId : h.target.segment.workspaceId) ===
        'climate-doc',
    ),
  );

  // Workspace isolation: querying Climate terms in Technical Education returns zero Climate assets
  const isolated = searchMedia(dataset, 'tech-edu', 'glacier');
  assert.equal(isolated.length, 0);

  // Bilingual Arabic/English query in Technical Education
  const arabicHits = searchMedia(dataset, 'tech-edu', 'توقيت الترجمة');
  assert.equal(arabicHits.length, 1);
  assert.equal(arabicHits[0].target.kind, 'segment');
  assert.equal(arabicHits[0].target.segment.assetId, 'ASSET-TEC-001104');

  // Modality filter restricts results accurately
  const ocrOnly = searchMedia(dataset, 'climate-doc', '', createDefaultFilters(), 'ocr');
  assert.ok(ocrOnly.length > 0);
  assert.ok(ocrOnly.every((h) => h.matchedModalities.includes('ocr')));

  // Combined filters: audio-only + use-allowed
  const filters = {
    ...createDefaultFilters(),
    mediaTypes: ['audio' as const],
    rightsStatuses: ['use-allowed' as const],
  };
  const audioHits = searchMedia(dataset, 'climate-doc', '', filters);
  assert.equal(audioHits.length, 1);
  assert.equal(audioHits[0].mediaType, 'audio');

  // Stable sorting produces identical output across repeated invocations
  const allClimate = searchMedia(dataset, 'climate-doc', '');
  const sortedA = sortMediaResults(allClimate, 'title', dataset).map((h) => h.id);
  const sortedB = sortMediaResults([...allClimate].reverse(), 'title', dataset).map((h) => h.id);
  assert.deepEqual(sortedA, sortedB);
});

test('temporal validation enforces [startMs, endMs) integer ms, clamps seeks, packs overlapping lanes and handles non-temporal images', () => {
  const dataset = createMediaIntelligenceFixtures();

  assert.equal(
    validateMediaSegment(
      {
        workspaceId: 'climate-doc',
        assetId: 'ASSET-CLL-000347',
        assetRevisionId: 'v3',
        startMs: 850_000,
        endMs: 942_000,
      },
      1_714_000,
    ).valid,
    true,
  );
  // Reject negative, zero-width, non-integer, overflow, and zero/missing duration
  for (const [seg, dur] of [
    [{ workspaceId: 'w', assetId: 'a', assetRevisionId: 'v1', startMs: -1, endMs: 1000 }, 5000],
    [{ workspaceId: 'w', assetId: 'a', assetRevisionId: 'v1', startMs: 1000, endMs: 1000 }, 5000],
    [{ workspaceId: 'w', assetId: 'a', assetRevisionId: 'v1', startMs: 10.5, endMs: 2000 }, 5000],
    [{ workspaceId: 'w', assetId: 'a', assetRevisionId: 'v1', startMs: 1000, endMs: 6000 }, 5000],
    [{ workspaceId: 'w', assetId: 'a', assetRevisionId: 'v1', startMs: 0, endMs: 1000 }, 0],
  ] as const) {
    assert.equal(validateMediaSegment(seg, dur).valid, false);
  }

  assert.equal(clampSeekMs(-500, 10_000), 0);
  assert.equal(clampSeekMs(99_999, 10_000), 10_000);
  assert.equal(clampSeekMs(500, null), 0);
  assert.equal(clampSeekMs(500, 0), 0);
  assert.equal(clampZoom(0.1), 1);
  assert.equal(clampZoom(50), 8);
  assert.equal(formatTimecode(850_000), '14:10');
  assert.equal(formatTimecode(3_661_000), '01:01:01');

  // Overlapping visual observations on ASSET-CLL-000347 pack into 2 distinct lanes
  const tracks = computeTrackLayouts(dataset.observations, 'ASSET-CLL-000347', 1_714_000);
  const visualTrack = tracks.find((t) => t.modality === 'visual')!;
  assert.equal(visualTrack.markers.length, 2);
  assert.equal(visualTrack.laneCount, 2);
  assert.ok(visualTrack.markers.every((m) => m.widthPct > 0 && m.leftPct >= 0 && m.leftPct <= 100));

  // Still image produces empty temporal tracks with zero division-by-zero NaNs
  const stillTracks = computeTrackLayouts(dataset.observations, 'ASSET-TEC-001112', null);
  assert.ok(stillTracks.every((t) => t.markers.length === 0 && t.laneCount === 1));

  // Context window derives Before / Matched / After from actual transcript timestamps
  const interview = dataset.assets.find((a) => a.id === 'ASSET-CLL-000347')!;
  const obs01 = dataset.observations.find((o) => o.id === 'OBS-CLL-01')!;
  const ctx = getContextWindow(
    interview,
    dataset.transcripts,
    dataset.observations,
    obs01.target,
    1,
  );
  assert.equal(ctx.before.available, true);
  assert.equal(ctx.matched.available, true);
  assert.equal(ctx.after.available, true);
  assert.equal(ctx.before.startMs, 838_000);
  assert.equal(ctx.after.endMs, 958_000);

  // Still image exposes explicit unavailable before/after temporal context
  const diagram = dataset.assets.find((a) => a.id === 'ASSET-TEC-001112')!;
  const stillCtx = getContextWindow(
    diagram,
    dataset.transcripts,
    dataset.observations,
    {
      kind: 'asset',
      workspaceId: 'tech-edu',
      assetId: diagram.id,
      assetRevisionId: diagram.assetRevisionId,
    },
    1,
  );
  assert.equal(stillCtx.before.available, false);
  assert.equal(stillCtx.after.available, false);
});

test('Filter AST validator rejects invalid combinations and depth overflow; Smart Collections recompute dynamically and diff snapshots', () => {
  const dataset = createMediaIntelligenceFixtures();

  const invalidCases: FilterGroup[] = [
    {
      kind: 'group',
      combinator: 'AND',
      children: [{ kind: 'condition', field: 'rightsAllowed', operator: 'eq', value: 'yes' }],
    },
    {
      kind: 'group',
      combinator: 'AND',
      children: [{ kind: 'condition', field: 'modality', operator: 'eq', value: 'smell' }],
    },
    {
      kind: 'group',
      combinator: 'AND',
      children: [{ kind: 'condition', field: 'mediaType', operator: 'in', value: [] }],
    },
    {
      kind: 'group',
      combinator: 'AND',
      children: [{ kind: 'condition', field: 'modality', operator: 'contains', value: 'vis' }],
    },
  ];
  for (const bad of invalidCases) {
    assert.equal(validateFilterAst(bad).valid, false);
  }

  // Deep nesting beyond MAX_FILTER_AST_DEPTH fails safely
  let deep: FilterGroup = { kind: 'group', combinator: 'AND', children: [] };
  for (let i = 0; i < MAX_FILTER_AST_DEPTH + 1; i++) {
    deep = { kind: 'group', combinator: 'AND', children: [deep] };
  }
  assert.equal(validateFilterAst(deep).valid, false);

  // Smart Collection evaluates dynamically and compares snapshot vs live membership
  const col = dataset.collections.find((c) => c.id === 'COL-CLL-EXPERTS')!;
  const eval1 = evaluateSmartCollection(col, dataset);
  assert.equal(eval1.validation.valid, true);
  assert.ok(eval1.hits.length >= 2);
  const diff1 = compareSnapshotToLive(col, eval1.hits);
  assert.equal(diff1.hasSnapshot, true);
  assert.ok(diff1.addedIds.length >= 1);

  const snapped = createCollectionSnapshot(col, eval1.hits, 'snap-test-2');
  const diff2 = compareSnapshotToLive(snapped, eval1.hits);
  assert.equal(diff2.addedIds.length, 0);
  assert.equal(diff2.removedIds.length, 0);

  // Mutating local Library rights dynamically recomputes collection membership
  dataset.rights = dataset.rights.map((r) =>
    r.id === 'RGT-8842' ? { ...r, status: 'restricted' } : r,
  );
  const evalAfterRights = evaluateSmartCollection(snapped, dataset);
  const diffAfter = compareSnapshotToLive(snapped, evalAfterRights.hits);
  assert.ok(diffAfter.removedIds.length >= 1);

  // Pure AST evaluation returns false for invalid AST without throwing
  const sampleHit = eval1.hits[0];
  const sampleAsset = dataset.assets.find((a) => a.id === 'ASSET-CLL-000347')!;
  assert.equal(
    evaluateFilterAst(invalidCases[0], {
      hit: sampleHit,
      asset: sampleAsset,
      observations: getObservationsForAsset(dataset, sampleAsset.id),
    }),
    false,
  );
});

test('index freshness detects revision mismatches, missing rights default to unknown, and missing observations are reported', () => {
  const dataset = createMediaIntelligenceFixtures();
  const climateAssets = dataset.assets.filter((a) => a.workspaceId === 'climate-doc');
  const climateStates = dataset.indexStates.filter((s) =>
    climateAssets.some((a) => a.id === s.assetId),
  );

  // Stale revision detection: Library v3 vs indexed v2
  const staleAsset = climateAssets.find((a) => a.id === 'ASSET-CLL-000352')!;
  const staleState = climateStates.find((s) => s.assetId === staleAsset.id)!;
  assert.equal(checkIndexFreshness(staleAsset, staleState), 'stale-revision');

  // Index summary derived strictly from workspace fixtures
  const health = summarizeIndexHealth(climateAssets, climateStates);
  assert.equal(health.totalAssets, 5);
  assert.equal(health.upToDateCount, 2);
  assert.equal(health.staleCount, 1);
  assert.equal(health.partialCount, 1);
  assert.equal(health.unindexedCount, 1);
  assert.equal(health.hasIncompleteCoverage, true);

  // Empty result diagnosis warns about incomplete coverage rather than asserting no media exists
  const emptyDiag = diagnoseEmptyResults(health, 'nonexistent-term', 'all', 0);
  assert.equal(emptyDiag.severity, 'warning');
  assert.ok(emptyDiag.reasons.some((r) => r.includes('unindexed')));

  // Missing rights on unindexed image resolves to 'unknown', never 'use-allowed'
  const stillHits = searchMedia(
    dataset,
    'climate-doc',
    'FieldReport',
    createDefaultFilters(),
    'assets',
  );
  assert.equal(stillHits.length, 1);
  assert.equal(stillHits[0].rightsStatus, 'unknown');

  // Missing observation IDs are explicitly reported by resolveSearchHit
  const brokenHit: MediaSearchHit = {
    ...stillHits[0],
    matchedObservationIds: ['OBS-DOES-NOT-EXIST'],
  };
  const resolved = resolveSearchHit(dataset, brokenHit)!;
  assert.deepEqual(resolved.missingObservationIds, ['OBS-DOES-NOT-EXIST']);
});

test('non-destructive handoff previews preserve provenance, surface rights warnings, exclude rejected observations and resolve 7 Skills Map adapters', () => {
  const dataset = createMediaIntelligenceFixtures();

  // Historical archive with restricted rights and a rejected observation
  const histHits = searchMedia(dataset, 'hist-doc', '');
  const classroomHit = histHits.find(
    (h) => h.target.kind === 'segment' && h.target.segment.assetId === 'ASSET-HST-002208',
  )!;
  const classroomAsset = dataset.assets.find((a) => a.id === 'ASSET-HST-002208')!;
  const preview = buildHandoffPreview({
    id: 'HO-TEST-1',
    targetModule: 'studio',
    hit: classroomHit,
    asset: classroomAsset,
    contextNote: 'Verify classroom OCR slate.',
    dataset,
  });
  assert.equal(preview.valid, true);
  assert.equal(preview.handoff.dispatched, false);
  assert.ok(!preview.handoff.observationIds.includes('OBS-HST-04'));
  assert.ok(preview.handoff.warnings.some((w) => w.includes('Excluded 1 rejected observation')));
  assert.ok(preview.handoff.warnings.some((w) => w.includes('Rights pending')));

  // Audio-only asset disables visual-only targets (Storyboard & Shot List)
  const audioAsset = dataset.assets.find((a) => a.id === 'ASSET-CLL-000364')!;
  const audioHit = searchMedia(dataset, 'climate-doc', 'reservoirs')[0];
  const targets = eligibleHandoffTargets(audioAsset, audioHit);
  assert.equal(targets.find((t) => t.target === 'storyboard')?.eligible, false);
  assert.equal(targets.find((t) => t.target === 'shot-list')?.eligible, false);
  assert.equal(targets.find((t) => t.target === 'studio')?.eligible, true);

  // All 7 requested Skills Map adapters resolve cleanly and stay non-executable
  const adapters = resolveMediaSkillAdapters();
  assert.equal(adapters.length, 7);
  assert.equal(SKILLS_REGISTRY_STATS.totalSkills, 306);
  assert.equal(SKILLS_REGISTRY_STATS.stageCount, 12);
  assert.equal(SKILLS_REGISTRY_STATS.totalScripts, 1932);
  assert.equal(SKILLS_REGISTRY_STATS.totalFindings, 274);
  assert.ok(
    adapters.every(
      (a) => a.executable === false && a.connectionStatus === 'Skill Adapter — Not Connected',
    ),
  );
});
