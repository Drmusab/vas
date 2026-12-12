import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScenesFixtures } from '../src/lib/scenes-topics/fixtures.ts';
import {
  sourceEditions,
  resolveReference,
  skillDescriptors,
} from '../src/lib/scenes-topics/catalog.ts';
import { researchSkills } from '../src/lib/research/registry.generated.ts';
import {
  applyBoundary,
  approveHandoff,
  coverage,
  draftImpact,
  duration,
  makeHandoff,
  matrix,
  newOpportunity,
  opportunityStale,
  overlapMs,
  pushHistory,
  reviewLink,
  topicStats,
  transitionOpportunity,
  undoHistory,
  unionDuration,
  validateData,
  validateInterval,
} from '../src/lib/scenes-topics/domain.ts';
const fixture = () => createScenesFixtures()[0];
test('all scene fixture graphs are deterministic and satisfy stable identity/range invariants', () => {
  const a = createScenesFixtures();
  assert.deepEqual(a, createScenesFixtures());
  assert.deepEqual(
    a.map((d) => d.scenes.length),
    [8, 8, 50, 100, 0],
  );
  for (const d of a) assert.equal(validateData(d), true);
  assert.equal(a[0].topics.length, 14);
  assert.equal(a[0].asset.durationMs, 772000);
  assert.equal(a[0].shots.length, 16);
});
test('half-open overlaps exclude adjacent boundaries and handle nested intervals', () => {
  assert.equal(overlapMs({ startMs: 0, endMs: 10 }, { startMs: 10, endMs: 20 }), 0);
  assert.equal(overlapMs({ startMs: 0, endMs: 20 }, { startMs: 5, endMs: 12 }), 7);
  assert.equal(duration({ startMs: 4, endMs: 10 }), 6);
});
test('interval validation rejects NaN, zero length, negative bounds and source overflow', () => {
  for (const r of [
    { startMs: 0, endMs: 0 },
    { startMs: -1, endMs: 10 },
    { startMs: NaN, endMs: 10 },
    { startMs: 10, endMs: 101 },
    { startMs: 20, endMs: 10 },
  ])
    assert.throws(() => validateInterval(r, 100));
});
test('union coverage never double counts repeated or overlapping occurrences', () => {
  assert.equal(
    unionDuration([
      { startMs: 0, endMs: 10 },
      { startMs: 5, endMs: 15 },
      { startMs: 7, endMs: 9 },
    ]),
    15,
  );
  assert.equal(
    coverage(
      [
        { startMs: 0, endMs: 10 },
        { startMs: 5, endMs: 15 },
      ],
      [{ startMs: 0, endMs: 15 }],
    ),
    100,
  );
  assert.equal(coverage([], []), 0);
});
test('transcript time coverage uses canonical edition spans and reports missing coverage', () => {
  const [ct, vsa] = createScenesFixtures();
  assert.ok(Math.abs(coverage(ct.scenes, sourceEditions[0].segments) - 92) < 0.001);
  assert.equal(coverage([vsa.scenes[7]], sourceEditions[1].segments), 0);
  assert.notEqual(ct.asset.id, 'ct-media');
});
test('topic occurrence count, scene count and coverage are different metrics', () => {
  const d = fixture(),
    m = topicStats(d, 'ct-long-topic-4');
  assert.equal(m.occurrences, 5);
  assert.equal(m.sceneCount, 3);
  assert.ok(m.coverageMs > 0 && m.coverageMs < d.asset.durationMs);
});
test('a crossing occurrence belongs to both scenes and repeated occurrences retain separate IDs', () => {
  const d = fixture(),
    cross = d.occurrences.find((o) => o.id === 'ct-long-occ-cross')!;
  assert.equal(d.scenes.filter((s) => overlapMs(s, cross) > 0).length, 2);
  const cells = matrix(d).filter((c) => c.topicId === 'ct-long-topic-4');
  assert.ok(cells.find((c) => c.sceneId === 'ct-long-scene-4')!.occurrenceIds.includes(cross.id));
  assert.ok(cells.find((c) => c.sceneId === 'ct-long-scene-5')!.occurrenceIds.includes(cross.id));
  assert.equal(cells.find((c) => c.sceneId === 'ct-long-scene-4')!.occurrenceIds.length, 3);
});
test('matrix cells retain rejected relationships and distinguish unlinked scenes', () => {
  const d = fixture(),
    cells = matrix(d);
  assert.equal(cells.length, 112);
  assert.equal(
    cells.find((c) => c.sceneId === 'ct-long-scene-2' && c.topicId === 'ct-long-topic-1')!
      .reviewStatus,
    'rejected',
  );
  assert.ok(
    cells
      .filter((c) => c.sceneId === 'ct-long-scene-8')
      .every((c) => c.strength === 'none' && c.reviewStatus === 'unlinked'),
  );
});
test('missing references remain explicit while Research and Transcript targets resolve read-only', () => {
  const d = fixture();
  assert.equal(
    resolveReference(d.references.find((r) => r.id === 'ct-long-ref-missing')).available,
    false,
  );
  assert.equal(
    resolveReference(d.references.find((r) => r.id === 'ct-long-ref-moment')).available,
    false,
  );
  assert.equal(
    resolveReference(d.references.find((r) => r.id === 'ct-long-ref-research')).available,
    true,
  );
  assert.equal(
    resolveReference(d.references.find((r) => r.id === 'ct-long-ref-speech-4')).available,
    true,
  );
  assert.equal(resolveReference(undefined).available, false);
});
test('registry descriptors resolve real canonical IDs including aliases', () => {
  assert.equal(skillDescriptors.length, 13);
  for (const d of skillDescriptors) assert.ok(researchSkills.some((s) => s.id === d.skillId));
  assert.equal(
    skillDescriptors.find((s) => s.name === 'story-red-team')!.skillId,
    'story-red-team-skill',
  );
  assert.ok(skillDescriptors.every((s) => s.registryStatus.includes('unverified')));
});
test('boundary preview is pure and identifies changes to overlap and opportunity provenance', () => {
  const d = fixture(),
    before = structuredClone(d),
    draft = {
      sceneId: 'ct-long-scene-4',
      startMs: 280000,
      endMs: 335000,
      basedOnRevision: 1,
      notes: 'Review sequence',
      reason: 'Broaden the selected context',
    };
  const impact = draftImpact(d, draft);
  assert.ok(impact.occurrenceIds.length > 0);
  assert.ok(impact.opportunityIds.length > 0);
  assert.deepEqual(d, before);
});
test('boundary save preserves original source, shots, occurrence timecodes and immutable revision before values', () => {
  const d = fixture(),
    n = applyBoundary(d, {
      sceneId: 'ct-long-scene-4',
      startMs: 280000,
      endMs: 335000,
      basedOnRevision: 1,
      notes: 'Review sequence',
      reason: 'Broaden selected context',
    });
  assert.equal(n.scenes[3].revision, 2);
  assert.equal(n.scenes[3].sourceRevision, 1);
  assert.equal(n.revisions.at(-1)!.before.startMs, 246000);
  assert.deepEqual(n.asset, d.asset);
  assert.deepEqual(n.shots, d.shots);
  assert.deepEqual(n.occurrences, d.occurrences);
  assert.ok(n.opportunities[0].needsReview);
  assert.ok(n.links.some((l) => l.sceneId === 'ct-long-scene-4' && l.needsReview));
});
test('links remain for review after all of their temporal support moves away', () => {
  const d = fixture(),
    link = d.links.find((l) => l.sceneId === 'ct-long-scene-4' && l.topicId === 'ct-long-topic-4')!,
    n = applyBoundary(d, {
      sceneId: 'ct-long-scene-4',
      startMs: 700000,
      endMs: 750000,
      basedOnRevision: 1,
      notes: '',
      reason: 'Investigate a new interval',
    });
  const retained = n.links.find((l) => l.id === link.id)!;
  assert.deepEqual(retained.occurrenceIds, link.occurrenceIds);
  assert.equal(retained.needsReview, true);
  assert.equal(matrix(n).find((c) => c.linkId === link.id)!.overlapMs, 0);
  assert.throws(
    () => reviewLink(n, link.id, 'approved', 'Confirmed the association'),
    /No occurrence/,
  );
  reviewLink(n, link.id, 'rejected', 'No current supporting occurrence');
  assert.equal(retained.reviewStatus, 'rejected');
});
test('new overlaps after boundary change create proposed links instead of automatically approved semantics', () => {
  const d = fixture(),
    n = applyBoundary(d, {
      sceneId: 'ct-long-scene-8',
      startMs: 570000,
      endMs: 750000,
      basedOnRevision: 1,
      notes: '',
      reason: 'Extend into previous context',
    });
  const added = n.links.filter((l) => l.sceneId === 'ct-long-scene-8');
  assert.ok(added.length);
  assert.ok(added.every((l) => l.reviewStatus === 'proposed' && l.needsReview));
});
test('stale, unchanged, invalid and unexplained boundary drafts cannot commit', () => {
  const d = fixture(),
    draft = {
      sceneId: 'ct-long-scene-4',
      startMs: 246000,
      endMs: 310000,
      basedOnRevision: 1,
      notes: '',
      reason: 'Review source',
    };
  assert.throws(() => applyBoundary(d, draft), /unchanged/);
  assert.throws(() => applyBoundary(d, { ...draft, basedOnRevision: 0 }), /revision/);
  assert.throws(() => applyBoundary(d, { ...draft, startMs: 400000 }), /interval/);
  assert.throws(() => applyBoundary(d, { ...draft, startMs: 250000, reason: 'why' }), /Explain/);
});
test('relationship review requires a rationale and retains an audit decision', () => {
  const d = fixture(),
    l = d.links.find((l) => l.sceneId === 'ct-long-scene-4')!;
  assert.throws(() => reviewLink(d, l.id, 'approved', ''), /explain/);
  reviewLink(d, l.id, 'approved', 'Reviewed the occurrence context');
  assert.equal(l.needsReview, false);
  assert.equal(l.reviewedSceneRevision, 1);
  assert.equal(d.events.at(-1)!.entityId, l.id);
});
test('opportunities begin as traceable drafts and require the complete review transition', () => {
  const d = fixture(),
    o = newOpportunity(d, ['ct-long-scene-4'], 'comparison');
  d.opportunities.push(o);
  assert.equal(o.status, 'draft');
  assert.ok(o.referenceIds.length);
  assert.equal(o.sceneRevisions['ct-long-scene-4'], 1);
  assert.throws(() => transitionOpportunity(d, o.id, 'approved'), /review/);
  transitionOpportunity(d, o.id, 'in_review');
  transitionOpportunity(d, o.id, 'approved');
  assert.equal(o.status, 'approved');
  transitionOpportunity(d, o.id, 'draft');
  assert.equal(o.status, 'draft');
});
test('rejection and return to draft are explicit and reviewable', () => {
  const d = fixture(),
    o = d.opportunities[0];
  transitionOpportunity(d, o.id, 'in_review');
  transitionOpportunity(d, o.id, 'rejected');
  assert.equal(o.status, 'rejected');
  transitionOpportunity(d, o.id, 'draft');
  assert.equal(o.status, 'draft');
  assert.equal(d.events.length, 3);
});
test('boundary changes make approved opportunities and existing handoffs stale', () => {
  const d = fixture(),
    o = d.opportunities[0];
  transitionOpportunity(d, o.id, 'in_review');
  transitionOpportunity(d, o.id, 'approved');
  const h = makeHandoff(d, o.id);
  d.handoffs.push(h);
  const n = applyBoundary(d, {
    sceneId: 'ct-long-scene-4',
    startMs: 250000,
    endMs: 310000,
    basedOnRevision: 1,
    notes: '',
    reason: 'Trim the initial lead-in',
  });
  assert.ok(opportunityStale(n, n.opportunities[0]));
  assert.throws(() => makeHandoff(n, o.id), /Approve/);
  assert.throws(() => approveHandoff(n, h.id), /stale/);
  assert.deepEqual(n.handoffs[0].ranges, h.ranges);
});
test('new and refreshed opportunity drafts exclude retained links without current overlap', () => {
  const d = fixture();
  const n = applyBoundary(d, {
    sceneId: 'ct-long-scene-4',
    startMs: 700000,
    endMs: 750000,
    basedOnRevision: 1,
    notes: '',
    reason: 'Move editorial focus to the final summary',
  });
  const o = n.opportunities[0];
  const originalReferences = [...o.referenceIds];
  assert.ok(o.topicIds.length > 0);
  transitionOpportunity(n, o.id, 'in_review');
  assert.throws(() => transitionOpportunity(n, o.id, 'approved'), /Source scenes changed/);
  transitionOpportunity(n, o.id, 'draft');
  assert.deepEqual(o.topicIds, []);
  assert.ok(originalReferences.every((id) => o.referenceIds.includes(id)));
  assert.deepEqual(newOpportunity(n, ['ct-long-scene-4']).topicIds, []);
  assert.equal(o.sceneRevisions['ct-long-scene-4'], 2);
});

test('handoff captures canonical IDs/ranges and approval never applies to another module', () => {
  const d = fixture(),
    o = d.opportunities[2],
    h = makeHandoff(d, o.id);
  d.handoffs.push(h);
  assert.equal(h.mediaAssetId, d.asset.id);
  assert.deepEqual(h.referenceIds, o.referenceIds);
  assert.equal(h.ranges[0].sceneId, o.sourceSceneIds[0]);
  approveHandoff(d, h.id);
  assert.equal(h.status, 'approved');
  assert.equal(h.applied, false);
});
test('undo restores an independent whole-domain snapshot and keeps a bounded history', () => {
  const d = fixture(),
    h = pushHistory([], d);
  d.scenes[0].bookmarked = true;
  const result = undoHistory(h);
  assert.equal(result.data!.scenes[0].bookmarked, false);
  assert.equal(result.history.length, 0);
  assert.equal(undoHistory([]).data, undefined);
  let history = h;
  for (let i = 0; i < 30; i++) history = pushHistory(history, d);
  assert.equal(history.length, 25);
});
test('identity validation rejects duplicate topics, dangling relationships and foreign media', () => {
  const d = fixture();
  d.topics.push({ ...d.topics[0] });
  assert.throws(() => validateData(d), /Duplicate/);
  const b = fixture();
  b.links[0].sceneId = 'foreign';
  assert.throws(() => validateData(b), /relationship/);
  const c = fixture();
  c.occurrences[0].mediaAssetId = 'foreign';
  assert.throws(() => validateData(c), /identity/);
});
test('empty data and larger matrices remain bounded and derive metrics without hardcoded scene counts', () => {
  const datasets = createScenesFixtures();
  for (const n of [50, 100]) {
    const d = datasets.find((d) => d.scenes.length === n)!;
    assert.equal(matrix(d).length, n * 14);
    assert.ok(d.scenes.every((s) => s.thumbnail === null));
  }
  const empty = datasets.at(-1)!;
  assert.deepEqual(matrix(empty), []);
  assert.equal(coverage(empty.scenes, []), 0);
  assert.throws(() => newOpportunity(empty, []), /Select/);
});
