import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSeriesFixtures, createSessionSeriesState } from '../src/lib/series/fixtures.ts';
import { createResearchFixtures } from '../src/lib/research/fixtures.ts';
import {
  makeProposal,
  approveProposal,
  rejectProposal,
  applyProposal,
  restoreAsProposal,
  reorderEpisodes,
  transitionEpisode,
  unlockEpisode,
  previewChangeImpact,
  previewReorderImpact,
  inspectProposalFreshness,
  prepareSeriesHandoff,
  handoffIssues,
  diffEpisodePlan,
  isTechAiScopeSeries,
  buildEp02CalculationOption,
  isStoredSeriesState,
} from '../src/lib/series/domain.ts';
import {
  assessEpisode,
  assessSeasonEpisodes,
  createSeasonValidationContext,
  validateContinuity,
  validateDependencyCandidate,
  inspectResearchReference,
  classifySetupLink,
  evaluateViewerEntry,
  primaryEpisodeAction,
} from '../src/lib/series/validators.ts';
import {
  MockSeriesResearchAdapter,
  RegistrySeriesSkillCatalog,
} from '../src/lib/series/services.ts';
import type { SeriesState, ChangeProposal } from '../src/lib/series/models.ts';

const research = () => createResearchFixtures();
test('series inspection with matching local IDs in a foreign workspace exposes no source content', () => {
  const state = createSeriesFixtures(),
    ref = state.researchReferences[0];
  const other = research();
  other.workspace.id = 'other';
  const result = inspectResearchReference(ref, other);
  assert.equal(result.source, undefined);
  assert.equal(result.evidence, undefined);
  assert.ok(result.issues.some((issue) => issue.includes('another workspace')));
});
function add(state: SeriesState, p: ChangeProposal) {
  state.proposals.push(p);
  state.impacts.push(p.impact);
  return state;
}
test('fixtures contain two domains, two seasons each, and one canonical six-episode VSA season', () => {
  const s = createSeriesFixtures();
  assert.equal(isStoredSeriesState(s), true);
  assert.equal(s.series.length, 2);
  assert.equal(s.seasons.length, 4);
  assert.equal(s.episodes.filter((e) => e.seasonId === 'vsa-season1').length, 6);
  assert.equal(s.threads.filter((t) => t.seasonId === 'vsa-season1').length, 8);
  assert.ok(!('sources' in s));
});
test('series references resolve real canonical Research identities without copying evidence', () => {
  const s = createSeriesFixtures(),
    r = research(),
    before = JSON.stringify(r);
  const inspected = inspectResearchReference(s.researchReferences[0], r);
  assert.deepEqual(inspected.issues, []);
  assert.equal(inspected.readOnly, true);
  assert.equal(JSON.stringify(r), before);
  assert.equal(s.researchReferences[0].sourceId, inspected.source?.id);
});
test('approving a proposal leaves canonical content unchanged until explicit apply', () => {
  const s = createSeriesFixtures(),
    before = structuredClone(s.canon[0]);
  const next = approveProposal(s, 'vsa-proposal-canon');
  assert.deepEqual(next.canon[0], before);
  assert.equal(next.proposals[0].status, 'approved');
  assert.equal(s.proposals[0].status, 'pending');
});
test('apply records immutable before/after history and preserves locked text', () => {
  const s = createSeriesFixtures(),
    locked = structuredClone(s.episodes.find((e) => e.id === 'vsa-s1-e06')!);
  const next = applyProposal(approveProposal(s, 'vsa-proposal-canon'), 'vsa-proposal-canon');
  const revision = next.revisions.find((r) => r.targetId === 'vsa-definition' && r.revision === 3)!;
  assert.equal(revision.before.definition, s.canon[0].definition);
  assert.notEqual(revision.after.definition, revision.before.definition);
  const affected = next.episodes.find((e) => e.id === locked.id)!;
  assert.equal(affected.title, locked.title);
  assert.equal(affected.status, 'locked');
  assert.equal(affected.needsReview, true);
  assert.equal(isStoredSeriesState(next), true);
});
test('pending or rejected changes cannot be applied', () => {
  const s = createSeriesFixtures();
  assert.throws(() => applyProposal(s, 'vsa-proposal-canon'), /approved/);
  const rejected = rejectProposal(s, 'vsa-proposal-canon');
  assert.throws(() => applyProposal(rejected, 'vsa-proposal-canon'), /approved/);
  assert.deepEqual(rejected.canon, s.canon);
});
test('concurrent proposals become stale after the first is applied', () => {
  let s = createSeriesFixtures();
  const p = makeProposal(
    s,
    'canon',
    'vsa-definition',
    { definition: 'A different bounded explanation.' },
    'Second proposal',
  );
  s = add(s, p);
  s = approveProposal(s, p.id);
  s = applyProposal(approveProposal(s, 'vsa-proposal-canon'), 'vsa-proposal-canon');
  assert.throws(() => applyProposal(s, p.id), /Stale/);
});
test('restore produces a new reviewable proposal and monotonic revision', () => {
  let s = createSeriesFixtures();
  const p = restoreAsProposal(s, 'vsa-revision1');
  s = add(s, p);
  const n = applyProposal(approveProposal(s, p.id), p.id);
  assert.equal(n.canon[0].revision, 3);
  assert.equal(n.canon[0].definition, s.revisions[0].before.definition);
  assert.equal(
    n.revisions.find((r) => r.targetId === 'vsa-definition' && r.revision === 3)
      ?.restoredFromRevisionId,
    'vsa-revision1',
  );
  assert.equal(s.canon[0].revision, 2);
});
test('hard prerequisite cycles are rejected while soft reference cycles remain valid', () => {
  const s = createSeriesFixtures(),
    candidate = s.dependencies.find((d) => d.id === 'vsa-invalid-candidate')!;
  assert.ok(validateDependencyCandidate(s, candidate).some((e) => e.includes('cycle')));
  assert.deepEqual(validateDependencyCandidate(s, { ...candidate, type: 'reference' }), []);
  assert.throws(
    () => makeProposal(s, 'dependency', candidate.id, { status: 'approved' }, 'Invalid cycle'),
    /cycle/,
  );
});
test('a new hard cycle introduced after proposal creation blocks application', () => {
  let s = createSeriesFixtures();
  const d = {
    ...s.dependencies[0],
    id: 'candidate',
    fromEpisodeId: 'vsa-s1-e02',
    toEpisodeId: 'vsa-s1-e03',
    status: 'proposed' as const,
  };
  s.dependencies.push(d);
  const p = makeProposal(s, 'dependency', d.id, { status: 'approved' }, 'Review prerequisite');
  s = approveProposal(add(s, p), p.id);
  s.dependencies.push({
    ...d,
    id: 'reverse',
    fromEpisodeId: d.toEpisodeId,
    toEpisodeId: d.fromEpisodeId,
    status: 'approved',
  });
  assert.throws(() => applyProposal(s, p.id), /cycle/);
});
test('withdrawing relationships preserves stable history and proposal references', () => {
  let s = createSeriesFixtures();
  const id = s.dependencies[0].id,
    p = makeProposal(s, 'dependency', id, { status: 'withdrawn' }, 'Withdraw');
  s = applyProposal(approveProposal(add(s, p), p.id), p.id);
  assert.equal(s.dependencies.find((d) => d.id === id)?.status, 'withdrawn');
  assert.equal(isStoredSeriesState(s), true);
});
test('reorder keeps all relationship IDs and surfaces chronology violations', () => {
  const s = createSeriesFixtures(),
    ids = s.episodes
      .filter((e) => e.seasonId === 'vsa-season1')
      .map((e) => e.id)
      .reverse();
  const next = reorderEpisodes(s, 'vsa-season1', ids);
  assert.deepEqual(next.dependencies, s.dependencies);
  assert.deepEqual(next.setups, s.setups);
  assert.deepEqual(next.arcBeats, s.arcBeats);
  assert.ok(
    validateContinuity(next, research(), 'vsa-season1').some(
      (i) => i.code === 'prerequisite-order',
    ),
  );
  assert.equal(isStoredSeriesState(next), true);
  assert.throws(() => reorderEpisodes(s, 'vsa-season1', [ids[0], ids[0]]), /each/);
});
test('explicit nonlinear approval is required for earlier payoff', () => {
  const s = createSeriesFixtures(),
    link = s.setups[0];
  const setup = s.arcBeats.find((b) => b.id === link.setupBeatId)!,
    payoff = s.arcBeats.find((b) => b.id === link.payoffBeatId)!;
  [setup.episodeId, payoff.episodeId] = [payoff.episodeId, setup.episodeId];
  assert.ok(validateContinuity(s, research()).some((i) => i.id === `payoff-order:${link.id}`));
  link.nonlinearReviewed = true;
  link.reviewRationale = 'Reviewed retrospective framing establishes the consequence first.';
  assert.ok(!validateContinuity(s, research()).some((i) => i.id === `payoff-order:${link.id}`));
  link.reviewStatus = 'pending';
  assert.ok(validateContinuity(s, research()).some((i) => i.id === `payoff-order:${link.id}`));
});
test('unresolved and missing payoff references produce explainable issues', () => {
  const s = createSeriesFixtures();
  assert.ok(validateContinuity(s, research()).some((i) => i.code === 'payoff-open'));
  s.setups[0].payoffBeatId = 'missing-beat';
  assert.ok(
    validateContinuity(s, research()).some(
      (i) => i.code === 'payoff-missing' && i.severity === 'blocking',
    ),
  );
});
test('continuity issue links are unique when setup and payoff share an episode', () => {
  const issues = validateContinuity(createSeriesFixtures(), research());
  for (const item of issues) assert.equal(item.episodeIds.length, new Set(item.episodeIds).size);
});
test('shared stale research references retain distinct episode issue identities', () => {
  const s = createSeriesFixtures(),
    ref = s.episodes[0].researchReferenceIds[0];
  s.episodes[1].researchReferenceIds = [ref];
  s.researchReferences.find((r) => r.id === ref)!.claimRevision = 0;
  const issues = validateContinuity(s, research());
  assert.equal(issues.length, new Set(issues.map((i) => i.id)).size);
});
test('locked episodes and their beats require an explicit unlock', () => {
  const s = createSeriesFixtures();
  assert.throws(
    () => makeProposal(s, 'episode', 'vsa-s1-e06', { title: 'Changed' }, 'Try edit'),
    /unlock/,
  );
  const beat = s.arcBeats.find((b) => b.episodeId === 'vsa-s1-e06')!;
  assert.throws(() => makeProposal(s, 'beat', beat.id, { title: 'Changed' }, 'Try edit'), /unlock/);
  assert.throws(() => unlockEpisode(s, 'vsa-s1-e06', 'short'), /12/);
  const next = unlockEpisode(
    s,
    'vsa-s1-e06',
    'Review changed evidence before revising the final episode.',
  );
  assert.equal(next.episodes.find((e) => e.id === 'vsa-s1-e06')?.status, 'editorial-review');
  assert.equal(next.episodes.find((e) => e.id === 'vsa-s1-e06')?.revision, 2);
  assert.equal(isStoredSeriesState(next), true);
});
test('readiness is gated by required claims, support, editorial approval and prerequisites', () => {
  const s = createSeriesFixtures(),
    r = research();
  assert.equal(assessEpisode(s, 'vsa-s1-e01', r).scriptEligible, true);
  s.episodes[0].requiredClaimIds = [];
  assert.equal(assessEpisode(s, 'vsa-s1-e01', r).evidenceReady, false);
  assert.equal(assessEpisode(s, 'vsa-s1-e06', r).dependenciesReady, false);
  assert.throws(() => transitionEpisode(s, 'vsa-s1-e03', 'ready-for-script', r), /one reviewed/);
});
test('source and claim revisions immediately invalidate readiness without editing Series text', () => {
  const s = createSeriesFixtures(),
    r = research(),
    before = JSON.stringify(s);
  r.claims.find((c) => c.id === 'vsa-c1')!.revision++;
  assert.equal(assessEpisode(s, 'vsa-s1-e01', r).evidenceReady, false);
  assert.ok(validateContinuity(s, r).some((i) => i.code === 'research-stale'));
  assert.equal(JSON.stringify(s), before);
});
test('stale canon evidence and prerequisite evidence both block downstream eligibility', () => {
  const s = createSeriesFixtures(),
    r = research();
  s.researchReferences.find((ref) => ref.id === 'vsa-ref-canon')!.claimRevision = 0;
  assert.equal(assessEpisode(s, 'vsa-s1-e01', r).canonReady, false);
  const fresh = createSeriesFixtures();
  fresh.researchReferences.find((ref) => ref.id === 'vsa-s1-e01-research')!.claimRevision = 0;
  assert.equal(assessEpisode(fresh, 'vsa-s1-e03', r).dependenciesReady, false);
});
test('changed relationship impact requires a fresh proposal review', () => {
  let s = createSeriesFixtures();
  const p = makeProposal(
    s,
    'episode',
    'vsa-s1-e02',
    { title: 'Bounded productivity evidence' },
    'Title edit',
  );
  s = approveProposal(add(s, p), p.id);
  s.dependencies.push({
    ...s.dependencies[0],
    id: 'new-dependent',
    fromEpisodeId: 'vsa-s1-e02',
    toEpisodeId: 'vsa-s1-e01',
    type: 'reference',
  });
  assert.throws(() => applyProposal(s, p.id), /impact is stale/);
});
test('moving a beat into locked content is rejected and new beats invalidate old handoffs', () => {
  const s = createSeriesFixtures(),
    beat = s.arcBeats.find((b) => b.episodeId === 'vsa-s1-e01')!;
  assert.throws(
    () => makeProposal(s, 'beat', beat.id, { episodeId: 'vsa-s1-e06' }, 'Move beat'),
    /Unlock/,
  );
  const h = prepareSeriesHandoff(s, 'vsa-s1-e01', research());
  s.arcBeats.push({ ...beat, id: 'new-required-beat' });
  assert.ok(
    handoffIssues(s, h, research()).some((issue) => issue.includes('beat requirements changed')),
  );
});
test('normative rule and editorial approval are independent', () => {
  const s = createSeriesFixtures(),
    entry = s.canon.find((c) => c.id === 'vsa-forbidden')!;
  assert.equal(entry.normative, 'forbidden');
  assert.equal(entry.approval, 'approved');
  s.episodes[0].title = 'Guaranteed productivity for everyone';
  assert.ok(validateContinuity(s, research()).some((i) => i.code === 'forbidden-framing'));
  entry.approval = 'draft';
  assert.ok(!validateContinuity(s, research()).some((i) => i.code === 'forbidden-framing'));
});
test('cross-series links and mutation of stable identifiers are rejected', () => {
  const s = createSeriesFixtures();
  assert.throws(
    () =>
      makeProposal(
        s,
        'episode',
        'vsa-s1-e01',
        { canonEntryIds: ['apollo-definition'] },
        'Cross series',
      ),
    /cross-series/,
  );
  assert.throws(
    () => makeProposal(s, 'episode', 'vsa-s1-e01', { id: 'changed' }, 'Identity'),
    /cannot/,
  );
  assert.throws(
    () => makeProposal(s, 'episode', 'vsa-s1-e01', { status: 'locked' }, 'Bypass'),
    /cannot/,
  );
});
test('impact follows direct and downstream links without crossing series boundaries', () => {
  const s = createSeriesFixtures(),
    impact = previewChangeImpact(s, 'episode', 'vsa-s1-e01');
  assert.ok(impact.episodeIds.includes('vsa-s1-e06'));
  assert.ok(impact.lockedEpisodeIds.includes('vsa-s1-e06'));
  assert.ok(impact.threadIds.length > 0);
  assert.ok(impact.episodeIds.every((id) => id.startsWith('vsa')));
});
test('handoffs preserve context, remain unapplied and detect stale versions', () => {
  const s = createSeriesFixtures(),
    r = research(),
    h = prepareSeriesHandoff(s, 'vsa-s1-e01', r);
  assert.equal(h.applied, false);
  assert.ok(h.canonRevisions.length);
  assert.ok(h.researchReferenceIds.length);
  assert.ok(h.narrativeBeats.length);
  assert.deepEqual(handoffIssues(s, h, r), []);
  s.episodes[0].revision++;
  assert.ok(handoffIssues(s, h, r).some((i) => i.includes('older')));
  s.handoffs.push(h);
  assert.equal(isStoredSeriesState(s), true);
});
test('saved data rejects duplicate identities, invalid enums, dangling links and malformed revisions', () => {
  const fresh = createSeriesFixtures();
  for (const mutate of [
    (s: SeriesState) => s.episodes.push(s.episodes[0]),
    (s: SeriesState) => {
      Reflect.set(s.episodes[0], 'status', 'published');
    },
    (s: SeriesState) => {
      s.episodes[0].canonEntryIds = ['missing'];
    },
    (s: SeriesState) => {
      Reflect.set(s.revisions[0], 'before', {});
    },
  ]) {
    const s = structuredClone(fresh);
    mutate(s);
    assert.equal(isStoredSeriesState(s), false);
  }
  assert.equal(isStoredSeriesState(null), false);
});
test('adapter refresh is read-only and registry resolution reports actual metadata', () => {
  const r = research(),
    adapter = new MockSeriesResearchAdapter(() => r),
    s = createSeriesFixtures(),
    before = JSON.stringify(r);
  adapter.refresh();
  const loaded = adapter.load();
  loaded.claims[0].text = 'Client mutation';
  assert.equal(JSON.stringify(r), before);
  assert.notEqual(adapter.load().claims[0].text, 'Client mutation');
  const catalog = new RegistrySeriesSkillCatalog();
  assert.equal(catalog.skills().length, 306);
  for (const assignment of s.skillAssignments)
    if (assignment.skillId)
      assert.equal(catalog.resolve(assignment.skillId)?.id, assignment.skillId);
  assert.equal(catalog.resolve('invented-runtime'), undefined);
});

test('VSA season 1 graph has five active prerequisites and rejects cycles, self-links, and duplicate edges', () => {
  const s = createSeriesFixtures();
  const s1ActivePrereqs = s.dependencies
    .filter(
      (d) => d.seasonId === 'vsa-season1' && d.type === 'prerequisite' && d.status === 'approved',
    )
    .map((d) => `${d.fromEpisodeId}->${d.toEpisodeId}`);
  assert.deepEqual(s1ActivePrereqs, [
    'vsa-s1-e01->vsa-s1-e03',
    'vsa-s1-e02->vsa-s1-e05',
    'vsa-s1-e03->vsa-s1-e04',
    'vsa-s1-e04->vsa-s1-e06',
    'vsa-s1-e05->vsa-s1-e06',
  ]);
  const proposedCycle = s.dependencies.find((d) => d.id === 'vsa-invalid-candidate')!;
  assert.equal(proposedCycle.status, 'proposed');
  assert.equal(proposedCycle.fromEpisodeId, 'vsa-s1-e06');
  assert.equal(proposedCycle.toEpisodeId, 'vsa-s1-e01');
  assert.ok(validateDependencyCandidate(s, proposedCycle).some((e) => e.includes('cycle')));

  // Self-link rejected
  const selfLink = {
    ...s.dependencies[0],
    id: 'self-link',
    fromEpisodeId: 'vsa-s1-e01',
    toEpisodeId: 'vsa-s1-e01',
    status: 'proposed' as const,
  };
  assert.ok(validateDependencyCandidate(s, selfLink).some((e) => /itself|same/i.test(e)));

  // Duplicate active edge rejected
  const duplicate = {
    ...s.dependencies[0],
    id: 'dup-edge',
    fromEpisodeId: 'vsa-s1-e01',
    toEpisodeId: 'vsa-s1-e03',
    type: 'prerequisite' as const,
    status: 'proposed' as const,
  };
  assert.ok(
    validateDependencyCandidate(s, duplicate).some((e) => /already exists|duplicate/i.test(e)),
  );
});

test('Viewer Entry handles EP05 first-visit vs in-order, locked EP06 custom subset, and empty series unknown mapping', () => {
  const s = createSeriesFixtures();
  const r = research();

  const ep05First = evaluateViewerEntry(s, 'vsa-s1-e05', 'first-visit', [], r);
  assert.equal(ep05First.mappingKnown, true);
  assert.ok(
    ep05First.missingConcepts.some(
      (c) => c.label === 'Net time saved' && c.introducedInEpisodeId === 'vsa-s1-e02',
    ),
  );
  assert.ok(
    ep05First.upstreamIssues.some(
      (issue) => issue.episodeId === 'vsa-s1-e02' && issue.code === 'research-stale',
    ),
  );

  const ep05InOrder = evaluateViewerEntry(s, 'vsa-s1-e05', 'in-order', [], r);
  assert.equal(ep05InOrder.mappingKnown, true);
  assert.equal(ep05InOrder.missingConcepts.length, 0);
  // Upstream evidence hold from EP02 remains visible even when watching in order
  assert.ok(
    ep05InOrder.upstreamIssues.some(
      (issue) => issue.episodeId === 'vsa-s1-e02' && issue.code === 'research-stale',
    ),
  );

  const ep06Custom = evaluateViewerEntry(s, 'vsa-s1-e06', 'custom', ['vsa-s1-e04'], r);
  assert.deepEqual(
    ep06Custom.missingConcepts.map((c) => c.label),
    ['Break-even'],
  );
  assert.equal(ep06Custom.missingConcepts[0].introducedInEpisodeId, 'vsa-s1-e05');
  assert.equal(s.episodes.find((e) => e.id === 'vsa-s1-e06')?.status, 'locked');

  // Empty/new series without explicit concept mappings reports unknown rather than complete
  const emptySeries = structuredClone(s);
  emptySeries.conceptMappings = [];
  const unknownEntry = evaluateViewerEntry(emptySeries, 'vsa-s1-e05', 'first-visit', [], r);
  assert.equal(unknownEntry.mappingKnown, false);
});

test('EP02 calculation option preserves evidence hold, exposes direct/downstream impact, detects research-refresh staleness, and updates handoff on apply', () => {
  let s = createSeriesFixtures();
  const r = research();
  const ep02 = s.episodes.find((e) => e.id === 'vsa-s1-e02')!;
  const altPatch = buildEp02CalculationOption();
  const diffs = diffEpisodePlan(ep02, altPatch);
  assert.ok(diffs.length >= 4);
  assert.ok(String(altPatch.viewerPromise).includes('10'));
  assert.ok(String(altPatch.viewerPromise).includes('4'));
  assert.ok(String(altPatch.viewerPromise).includes('6'));
  // Required claims are preserved and evidence hold is NOT lifted
  assert.equal('requiredClaimIds' in altPatch, false);
  const ep02Assessment = assessEpisode(s, 'vsa-s1-e02', r);
  assert.equal(ep02Assessment.evidenceReady, false);
  assert.equal(primaryEpisodeAction(s, ep02, ep02Assessment).kind, 'inspect-reference');

  // Impact preview distinguishes EP05 (direct) and EP06 (downstream + protected locked)
  const impact = previewChangeImpact(s, 'episode', 'vsa-s1-e02', r);
  const ep05Detail = impact.episodeDetails?.find((d) => d.episodeId === 'vsa-s1-e05');
  const ep06Detail = impact.episodeDetails?.find((d) => d.episodeId === 'vsa-s1-e06');
  assert.equal(ep05Detail?.relation, 'direct');
  assert.equal(ep06Detail?.relation, 'downstream');
  assert.equal(ep06Detail?.protectedLocked, true);
  assert.ok(impact.lockedEpisodeIds.includes('vsa-s1-e06'));

  // Rejecting / cancelling leaves canonical state untouched
  const beforeReject = JSON.stringify(s.episodes);
  const pCancel = makeProposal(
    s,
    'episode',
    'vsa-s1-e02',
    altPatch,
    'Compare EP02 option',
    'local-editor',
    r,
  );
  const sWithCancel = rejectProposal(add(structuredClone(s), pCancel), pCancel.id);
  assert.equal(JSON.stringify(sWithCancel.episodes), beforeReject);

  // Research refresh after proposal creation triggers stale-review block
  const pResearch = makeProposal(
    s,
    'episode',
    'vsa-s1-e02',
    altPatch,
    'EP02 calculation option',
    'local-editor',
    r,
  );
  s = add(s, pResearch);
  assert.equal(inspectProposalFreshness(s, pResearch, r).stale, false);
  const refreshedResearch = structuredClone(r);
  refreshedResearch.sources.find((src) => src.id === 'vsa-s2')!.currentSnapshotId = 'vsa-s2-v3';
  const staleCheck = inspectProposalFreshness(s, pResearch, refreshedResearch);
  assert.equal(staleCheck.stale, true);
  assert.ok(staleCheck.reasons.some((reason) => /research|evidence|source/i.test(reason)));
  assert.throws(() => approveProposal(s, pResearch.id, refreshedResearch), /stale/i);

  // Applying a coherent approved edit updates the episode and blocks duplicate apply
  const sApply = applyProposal(approveProposal(s, pResearch.id, r), pResearch.id, r);
  assert.ok(sApply.episodes.find((e) => e.id === 'vsa-s1-e02')!.viewerPromise.includes('6 min'));
  assert.throws(() => applyProposal(sApply, pResearch.id, r), /approved/i);

  // Applying an edit on eligible EP01 updates prepared handoff brief
  const pEp01 = makeProposal(
    sApply,
    'episode',
    'vsa-s1-e01',
    { viewerPromise: 'Updated EP01 promise explaining bounded delegation handoffs.' },
    'Refine EP01 promise',
    'local-editor',
    r,
  );
  const sEp01 = applyProposal(
    approveProposal(add(structuredClone(sApply), pEp01), pEp01.id, r),
    pEp01.id,
    r,
  );
  const brief = prepareSeriesHandoff(sEp01, 'vsa-s1-e01', r);
  assert.equal(brief.viewerPromise, 'Updated EP01 promise explaining bounded delegation handoffs.');
  assert.equal(brief.applied, false);
});

test('Bible impact counts 6 + 3 = 9 episodes including 1 locked, cites forbidden passages, and distinguishes linked-draft payoffs', () => {
  const s = createSeriesFixtures();
  const r = research();

  // Cross-season canon impact: 6 S1 + 3 S2 = 9, including 1 locked episode
  const canonImpact = previewChangeImpact(s, 'canon', 'vsa-definition', r);
  assert.equal(canonImpact.episodeIds.length, 9);
  assert.deepEqual(canonImpact.lockedEpisodeIds, ['vsa-s1-e06']);
  const s1Count = canonImpact.episodeDetails!.filter((d) => d.seasonId === 'vsa-season1').length;
  const s2Count = canonImpact.episodeDetails!.filter((d) => d.seasonId === 'vsa-season2').length;
  assert.equal(s1Count, 6);
  assert.equal(s2Count, 3);

  // Passage-backed forbidden-framing warning & terminology-overlap review suggestion
  const sWarn = structuredClone(s);
  sWarn.episodes[0].viewerPromise =
    'This workflow promises guaranteed productivity for every creator.';
  const warnIssues = validateContinuity(sWarn, r);
  const forbidden = warnIssues.find((i) => i.code === 'forbidden-framing');
  assert.ok(forbidden);
  assert.equal(forbidden!.matchedField, 'Viewer promise');
  assert.ok(forbidden!.matchedExcerpt?.toLowerCase().includes('guaranteed productivity'));
  assert.ok(forbidden!.whyItMatters && forbidden!.evidenceLocation);

  sWarn.canon.push({
    ...sWarn.canon[0],
    id: 'vsa-overlap-test',
    title: sWarn.canon[0].title,
    definition: 'Alternate working wording for bounded delegation scope.',
    approval: 'approved',
  });
  const overlap = validateContinuity(sWarn, r).find((i) => i.code === 'terminology-overlap');
  assert.ok(overlap);
  assert.equal(overlap!.severity, 'warning');
  assert.ok(/review suggestion/i.test(overlap!.explanation));

  // Setup/payoff 4-state classification: open -> linked-draft -> approved-resolution
  const failureLink = s.setups.find((link) => link.id === 'vsa-s1-thread3-link')!;
  assert.equal(classifySetupLink(s, failureLink), 'open-question');

  const draftBeatId = 'ep04-draft-resolution';
  s.arcBeats.push({
    id: draftBeatId,
    seriesId: 'vsa',
    threadId: failureLink.threadId,
    episodeId: 'vsa-s1-e04',
    title: 'Draft checkpoint answer',
    type: 'resolution',
    description: 'Draft review-checkpoint beat addressing failure risk.',
    researchReferenceIds: [],
    approval: 'draft',
    revision: 1,
  });
  failureLink.payoffBeatId = draftBeatId;
  failureLink.status = 'open';
  failureLink.reviewStatus = 'pending';
  assert.equal(classifySetupLink(s, failureLink), 'linked-draft');
  assert.ok(validateContinuity(s, r, 'vsa-season1').some((i) => i.code === 'payoff-draft'));

  // Approving beat alone is not enough until link review is also approved
  s.arcBeats.find((b) => b.id === draftBeatId)!.approval = 'approved';
  assert.equal(classifySetupLink(s, failureLink), 'linked-draft');

  // Approving both beat and link promotes to approved-resolution
  failureLink.status = 'resolved';
  failureLink.reviewStatus = 'approved';
  assert.equal(classifySetupLink(s, failureLink), 'approved-resolution');

  // Applying a reviewed setup proposal on an open setup (null -> beatId) remains valid stored state
  const sSetup = createSeriesFixtures();
  sSetup.arcBeats.push({
    id: 'ep04-draft-stored',
    seriesId: 'vsa',
    threadId: 'vsa-s1-thread3',
    episodeId: 'vsa-s1-e04',
    title: 'Draft resolution stored',
    type: 'resolution',
    description: 'Draft answer stored cleanly.',
    researchReferenceIds: [],
    approval: 'draft',
    revision: 1,
  });
  const pSetup = makeProposal(
    sSetup,
    'setup',
    'vsa-s1-thread3-link',
    { payoffBeatId: 'ep04-draft-stored', status: 'open', reviewStatus: 'pending' },
    'Link draft resolution',
    'local-editor',
    r,
  );
  const sSetupApplied = applyProposal(
    approveProposal(add(sSetup, pSetup), pSetup.id, r),
    pSetup.id,
    r,
  );
  assert.equal(isStoredSeriesState(sSetupApplied), true);

  // Skill tech/AI scope guard
  assert.equal(isTechAiScopeSeries(s.series.find((item) => item.id === 'vsa')), true);
  assert.equal(isTechAiScopeSeries(s.series.find((item) => item.id === 'apollo')), false);
  assert.equal(isTechAiScopeSeries(createSeriesFixtures('medical-media').series[0]), false);
});

test('handoff detects beat content edits keeping the same ID and flags legacy packets missing provenance', () => {
  const s = createSeriesFixtures();
  const r = research();
  const h = prepareSeriesHandoff(s, 'vsa-s1-e01', r);
  assert.deepEqual(handoffIssues(s, h, r), []);
  assert.ok(h.beatProvenance && h.beatProvenance.length > 0);
  assert.ok(h.researchProvenance && h.researchProvenance.length > 0);

  // Edit beat content while preserving exact ID
  const ep1Beat = s.arcBeats.find((b) => b.episodeId === 'vsa-s1-e01')!;
  ep1Beat.title = 'Edited beat wording with unchanged ID';
  const editIssues = handoffIssues(s, h, r);
  assert.ok(editIssues.some((msg) => /beat content changed|beat/i.test(msg)));

  // Legacy packet without beatProvenance / researchProvenance requires re-review
  const legacyPacket = { ...h };
  delete legacyPacket.beatProvenance;
  delete legacyPacket.researchProvenance;
  const legacyIssues = handoffIssues(createSeriesFixtures(), legacyPacket, r);
  assert.ok(legacyIssues.some((msg) => /provenance|re-review/i.test(msg)));

  // Reorder preview surfaces chronology issues non-destructively
  const s1Ids = s.episodes.filter((e) => e.seasonId === 'vsa-season1').map((e) => e.id);
  const reorderCheck = previewReorderImpact(s, 'vsa-season1', [...s1Ids].reverse(), r);
  assert.ok(reorderCheck.movedEpisodeIds.length > 0);
  assert.ok(reorderCheck.newlyBrokenPrerequisites.some((i) => i.code === 'prerequisite-order'));
});

test('legacy v3.1 storage without new optional fields passes validation and converging 30/100-episode DAG matches uncached assessment', () => {
  const legacy = structuredClone(createSeriesFixtures());
  delete legacy.conceptMappings;
  for (const ep of legacy.episodes) delete ep.viewerSuccessCriterion;
  assert.equal(isStoredSeriesState(legacy), true);

  function buildConvergingSeason(count: number) {
    const base = createSeriesFixtures();
    const r = research();
    const templateEp = base.episodes.find((e) => e.id === 'vsa-s1-e01')!;
    const seasonId = `perf-s-${count}`;
    base.seasons = [
      {
        id: seasonId,
        seriesId: 'vsa',
        number: 9,
        title: `Perf Season ${count}`,
        arc: 'Deterministic converging DAG',
        goal: 'Benchmark continuity and readiness',
        revision: 1,
      },
    ];
    base.episodes = [];
    base.dependencies = [];
    base.arcBeats = [];
    base.setups = [];
    base.threads = [base.threads[0]];
    base.threads[0].seasonId = seasonId;
    for (let i = 1; i <= count; i++) {
      const epId = `perf-${count}-e${String(i).padStart(3, '0')}`;
      base.episodes.push({
        ...structuredClone(templateEp),
        id: epId,
        seasonId,
        order: i,
        title: `Episode ${i}`,
        status: i === count ? 'locked' : 'ready-for-script',
        researchReferenceIds: ['vsa-s1-e01-research'],
        canonEntryIds: ['vsa-definition'],
        narrativeThreadIds: [base.threads[0].id],
      });
    }
    // Two parallel tracks converging every 10 episodes (deterministic converging DAG)
    for (let i = 1; i <= count; i++) {
      const cur = base.episodes[i - 1].id;
      if (i > 2 && i % 10 !== 0) {
        base.dependencies.push({
          id: `dep-track-${count}-${i}`,
          seriesId: 'vsa',
          seasonId,
          fromEpisodeId: base.episodes[i - 3].id,
          toEpisodeId: cur,
          type: 'prerequisite',
          description: 'Track continuation',
          status: 'approved',
          revision: 1,
        });
      }
      if (i % 10 === 0) {
        base.dependencies.push(
          {
            id: `dep-hub-a-${count}-${i}`,
            seriesId: 'vsa',
            seasonId,
            fromEpisodeId: base.episodes[i - 3].id,
            toEpisodeId: cur,
            type: 'prerequisite',
            description: 'Converge track A',
            status: 'approved',
            revision: 1,
          },
          {
            id: `dep-hub-b-${count}-${i}`,
            seriesId: 'vsa',
            seasonId,
            fromEpisodeId: base.episodes[i - 2].id,
            toEpisodeId: cur,
            type: 'prerequisite',
            description: 'Converge track B',
            status: 'approved',
            revision: 1,
          },
        );
      }
    }
    return { state: base, seasonId, r };
  }

  // 30-episode exact equivalence between memoized season context and per-episode assessEpisode
  const perf30 = buildConvergingSeason(30);
  const batch30 = assessSeasonEpisodes(perf30.state, perf30.r, perf30.seasonId);
  const ctx30 = createSeasonValidationContext(perf30.state, perf30.r, perf30.seasonId);
  assert.ok(ctx30.issues.length >= 0);
  for (const ep of perf30.state.episodes) {
    assert.deepEqual(batch30.get(ep.id), assessEpisode(perf30.state, ep.id, perf30.r));
  }

  // 100-episode converging DAG completes cleanly and matches independent assessment on root/hub/leaf
  const perf100 = buildConvergingSeason(100);
  const start = performance.now();
  const batch100 = assessSeasonEpisodes(perf100.state, perf100.r, perf100.seasonId);
  const elapsedMs = performance.now() - start;
  assert.equal(batch100.size, 100);
  assert.ok(elapsedMs < 500, `Expected 100-episode season validation < 500ms, got ${elapsedMs}ms`);
  for (const sampleId of ['perf-100-e001', 'perf-100-e050', 'perf-100-e100']) {
    assert.deepEqual(batch100.get(sampleId), assessEpisode(perf100.state, sampleId, perf100.r));
  }
});

test('createSessionSeriesState produces a valid empty generic workspace with isolated Research adapter and zero fixture leakage', () => {
  const empty = createSessionSeriesState({
    workspaceId: 'history-cities',
    name: 'تاريخ المدن',
  });
  assert.equal(isStoredSeriesState(empty), true);
  assert.equal(empty.workspace.id, 'history-cities');
  assert.equal(empty.workspace.name, 'تاريخ المدن');
  assert.equal(empty.series.length, 0);
  assert.equal(empty.seasons.length, 0);
  assert.equal(empty.episodes.length, 0);
  assert.equal(empty.canon.length, 0);
  assert.equal(empty.threads.length, 0);
  assert.equal(empty.researchReferences.length, 0);
  assert.ok(empty.agents.length > 0);
  assert.ok(empty.agents.every((agent) => agent.connected === false));
  const raw = JSON.stringify(empty);
  assert.equal(raw.includes('VSA — Intelligent Delegation'), false);
  assert.equal(raw.includes('Apollo — Decisions'), false);
  assert.equal(raw.includes('CT Interpretation'), false);

  const adapter = new MockSeriesResearchAdapter(undefined, 'history-cities', 'تاريخ المدن');
  const researchState = adapter.load();
  assert.equal(researchState.workspace.id, 'history-cities');
  assert.equal(researchState.sources.length, 0);
  assert.equal(researchState.claims.length, 0);
  assert.deepEqual(validateContinuity(empty, researchState, ''), []);
  assert.deepEqual(createSeasonValidationContext(empty, researchState, '').issues, []);
});
