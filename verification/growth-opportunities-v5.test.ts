import {
  buildStrategicCoverageMatrix,
  compareStrategicAlternatives,
  evaluateGrowthConcentration,
} from '../src/lib/strategy/landscape.ts';
import { proposeReallocation } from '../src/lib/strategy/allocation-draft.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createChannelsFixtureDataset } from '../src/lib/channels/fixtures.ts';
import { createDesk } from '../src/lib/strategy/fixtures.ts';
import { clone, ref, undo, type Context } from '../src/lib/strategy/domain.ts';
import {
  calculateAllocationSummary,
  validateAllocationPlan,
  currentPlan,
  findChild,
  evaluateCapacityReserve,
  hoursToMinutes,
} from '../src/lib/strategy/capacity.ts';
import {
  advanceProposal,
  createCommitmentProposal,
  reviewCommitment,
  selectedProposal,
  validateCommitmentProposal,
} from '../src/lib/strategy/allocation-workflow.ts';
import {
  authorized,
  chosen,
  evaluateCommitmentEligibility,
  evaluateSunsetConditions,
  validateGrowthThesis,
} from '../src/lib/strategy/allocation-rules.ts';
import {
  configureCapacity,
  moveCapacity,
  saveThesis,
  setChild,
  setParent,
  restoreBranch,
} from '../src/lib/strategy/allocation-draft.ts';
import {
  buildCommitmentReviewHandoff,
  attachOutcome,
  submitHandoff,
  validateHandoffScope,
  draftFromPacket,
} from '../src/lib/strategy/allocation-handoffs.ts';
const key = 'OPP-021@r1',
  sid = 'SL-TH-004';
function fixture() {
  const d = createChannelsFixtureDataset(),
    s = createDesk(d, 'ws-ai-learning-demo', 'CHN-YT-MAIN');
  s.loaded = true;
  return { s, d };
}
function submit(q: Context) {
  for (const run of [
    () => createCommitmentProposal(q),
    () => advanceProposal(q, selectedProposal(q.s)!),
    () => advanceProposal(q, selectedProposal(q.s)!),
  ]) {
    const r = run();
    assert.equal(r.ok, true, r.reason);
  }
  return selectedProposal(q.s)!;
}
function approve(q: Context) {
  const c = reviewCommitment(q, submit(q), 'Approved', 'Pilot within scope');
  assert.equal(c.ok, true, c.reason);
  return selectedProposal(q.s)!;
}
function summary({ s }: Context) {
  const { plan, envelope } = s.draft.allocation;
  return calculateAllocationSummary(plan, envelope);
}
function gates(q: Context) {
  return evaluateCommitmentEligibility(
    q,
    q.s.draft.allocation,
    chosen(q.s)!,
    q.s.allocation.opportunity,
  );
}
test('80h, 64h, 16h and zero spendable headroom', () => {
  const x = summary(fixture());
  assert.deepEqual(
    [
      x.availableMinutes,
      x.allocatedMinutes,
      x.remainingMinutes,
      x.protectedReserveMinutes,
      x.allocatableHeadroomMinutes,
      x.utilizationRatio,
    ],
    [4800, 3840, 960, 960, 0, 0.8],
  );
});
test('reserve deficit blocks submission without silent redistribution', () => {
  const q = fixture();
  assert.equal(setParent(q.s, sid, 1680).ok, false);
  assert.equal(summary(q).reserveDeficitMinutes, 480);
  createCommitmentProposal(q);
  assert.equal(advanceProposal(q, selectedProposal(q.s)!).ok, false);
});
test('release eight unassigned hours, restore and compare alternatives independently', () => {
  const q = fixture();
  setParent(q.s, sid, 720);
  assert.equal(summary(q).allocatableHeadroomMinutes, 480);
  const pin = ref(q.s.draft.allocation.plan);
  undo(q.s);
  assert.equal(summary(q).allocatableHeadroomMinutes, 0);
  restoreBranch(q.s, pin);
  assert.equal(summary(q).allocatedMinutes, 3360);
});
test('children never count twice and cannot exceed their parent', () => {
  const q = fixture(),
    a = q.s.draft.allocation.plan.slices[0];
  assert.deepEqual([a.minutes, a.children[0].minutes], [1200, 720]);
  assert.equal(setChild(q.s, key, 1260, 'Validate').ok, false);
  assert.equal(summary(q).allocatedMinutes, 3840);
});
test('zero capacity, negative, NaN and infinity are explicit', () => {
  const q = fixture();
  assert.equal(evaluateCapacityReserve(0, 0, 0).utilizationRatio, null);
  for (const n of [-1, NaN, Infinity]) {
    assert.equal(hoursToMinutes(n), null);
    assert.equal(setParent(q.s, sid, n).ok, false);
  }
  assert.equal(configureCapacity(q.s, 0, 960).ok, false);
  assert.equal(configureCapacity(q.s, 4800, 900).ok, false);
});
test('missing capacity blocks a material intervention', () => {
  const q = fixture();
  q.s.allocation.missingEnvelope = true;
  assert.equal(gates(q).gates.find((g) => g.name === 'Capacity')!.status, 'unknown');
  assert.equal(gates(q).ok, false);
});
test('overlapping opportunity assignments and unconfirmed transfers blocked', () => {
  const q = fixture(),
    t = clone(chosen(q.s)!);
  t.opportunities.push('OPP-034@r1');
  assert.equal(saveThesis(q.s, t, false).ok, false);
  assert.equal(saveThesis(q.s, t, true).ok, false);
  assert.equal(moveCapacity(q.s, sid, 'SL-TH-006', 480, false).ok, false);
  assert.ok(moveCapacity(q.s, sid, 'SL-TH-006', 480, true).ok);
  assert.equal(summary(q).allocatedMinutes, 3840);
});
test('doctrine conflict stops progression', () => {
  const q = fixture();
  chosen(q.s)!.mechanism = 'Clickbait';
  assert.equal(gates(q).ok, false);
});
test('bounded exploration tolerates missing evidence, commitment requires support', () => {
  const q = fixture();
  q.s.signal = 'Missing';
  setChild(q.s, key, 240, 'Explore');
  assert.ok(gates(q).ok);
  setChild(q.s, key, 240, 'Commit');
  assert.equal(gates(q).ok, false);
});
test('unknown mandatory permission blocks while optional failure remains local', () => {
  const q = fixture();
  q.s.optionalFailed = true;
  assert.ok(gates(q).ok);
  q.s.permission = 'Unknown';
  assert.equal(gates(q).ok, false);
});
test('approval is pinned and a draft edit never rewrites the approved revision', () => {
  const q = fixture(),
    p = approve(q),
    base = currentPlan(q.s)!;
  assert.equal(ref(base), p.plan);
  setChild(q.s, key, 600, 'Validate');
  assert.equal(findChild(base, key)!.minutes, 720);
  assert.equal(authorized(q.s)[0].proposedTotalMinutes, 720);
  const next = submit(q);
  assert.equal(next.netMinutes, -120);
});
test('stale submissions revalidate at human review', () => {
  const q = fixture(),
    p = submit(q);
  q.s.allocation.rights = 'Unknown';
  assert.equal(reviewCommitment(q, p, 'Approved', 'Go').ok, false);
  q.s.allocation.rights = 'Allowed';
  setParent(q.s, sid, 1080);
  assert.equal(validateCommitmentProposal(q, p).ok, false);
  assert.ok(reviewCommitment(q, p, 'Returned', 'Update plan').ok);
  assert.equal(authorized(q.s).length, 0);
});
test('expired envelope and deadline require reassessment without release', () => {
  const q = fixture(),
    p = approve(q);
  q.s.now = '2027-01-02T00:00:00Z';
  assert.equal(evaluateSunsetConditions(q.s, p).ok, false);
  assert.equal(authorized(q.s).length, 1);
  assert.equal(validateAllocationPlan(q.s, q.s.draft.allocation).ok, false);
});
test('reviewed packet is scoped, deduplicated and usable by Playbooks', () => {
  const q = fixture(),
    p = approve(q),
    h = buildCommitmentReviewHandoff(q.s, p)!;
  assert.equal(validateHandoffScope(q, { ...h, minutes: 800 }).ok, false);
  assert.ok(submitHandoff(q, h).ok);
  assert.equal(submitHandoff(q, h).ok, false);
  assert.ok(draftFromPacket(q, h).ok);
  assert.equal(q.s.draft.plan!.playbook.hours, 12);
});
test('defer and reject grant no capacity', () => {
  for (const status of ['Deferred', 'Rejected'] as const) {
    const q = fixture();
    setChild(q.s, key, 0, 'Defer');
    const p = submit(q);
    assert.equal(reviewCommitment(q, p, 'Approved', 'Go').ok, false);
    assert.ok(reviewCommitment(q, p, status, 'Pause').ok);
    assert.equal(currentPlan(q.s), undefined);
  }
});
test('reviewed contradictory experiment triggers reassessment', () => {
  const q = fixture(),
    p = approve(q),
    h = buildCommitmentReviewHandoff(q.s, p)!;
  submitHandoff(q, h);
  assert.ok(attachOutcome(q.s, h.id, 'not-supported').ok);
  assert.equal(evaluateSunsetConditions(q.s, p).ok, false);
  assert.equal(authorized(q.s).length, 1);
});
test('cross-workspace references and duplicate shared capacity claims fail closed', () => {
  const q = fixture(),
    d = q.s.draft.allocation;
  assert.equal(validateGrowthThesis(q.s, { ...chosen(q.s)!, workspaceId: 'other' }).ok, false);
  d.plan.channelRef = d.envelope!.channelRef = 'CHN-YT-OTHER';
  assert.equal(summary(q).ok, false);
});
test('multi-objective coverage deduplicates keys and distinguishes requested from approved', () => {
  const q = fixture(),
    first = buildStrategicCoverageMatrix(q);
  assert.equal(first.unique, 9);
  assert.ok(first.columns.flatMap((c) => c.keys).length > first.unique);
  assert.equal(first.columns[0].approved.length, 0);
  const p = approve(q);
  assert.equal(buildStrategicCoverageMatrix(q).columns[0].approved[0], p.decision);
  assert.equal(
    evaluateGrowthConcentration(q.s).some((z) => z.warning),
    false,
  );
  q.s.allocation.concentration = 49;
  assert.ok(evaluateGrowthConcentration(q.s).some((z) => z.warning));
  assert.equal(compareStrategicAlternatives(q, q.s.draft.allocation.theses).options.length, 6);
});
test('supported evergreen commitment and validation can share one plan, without double charging', () => {
  const q = fixture();
  approve(q);
  q.s.allocation.thesis = 'TH-006';
  q.s.allocation.opportunity = 'OPP-034@r1';
  assert.equal(approve(q).requested, 'Commit');
  assert.equal(authorized(q.s).length, 2);
  assert.equal(summary(q).allocatedMinutes, 3840);
  setChild(q.s, key, 0, 'Defer');
  assert.equal(gates(q).ok, false);
});
test('partial evidence reopens a Commit review and blocks handoff', () => {
  const q = fixture();
  q.s.allocation.thesis = 'TH-006';
  q.s.allocation.opportunity = 'OPP-034@r1';
  const p = approve(q),
    packet = buildCommitmentReviewHandoff(q.s, p)!;
  q.s.signal = 'Partial';
  assert.equal(submitHandoff(q, packet).ok, false);
  assert.ok(buildStrategicCoverageMatrix(q).columns.some((c) => c.stale.includes(p.decision!)));
});
test('prerequisites must be resolved and metadata hygiene has a materiality limit', () => {
  const q = fixture();
  setChild(q.s, key, 0, 'Defer');
  q.s.allocation.opportunity = 'OPP-028@r1';
  setChild(q.s, 'OPP-028@r1', 180, 'Validate');
  assert.equal(gates(q).ok, false);
  q.s.allocation.completed.push('OPP-041@r1');
  assert.ok(gates(q).ok);
  const t = clone(chosen(q.s)!);
  t.primary = 'Tags Hygiene';
  saveThesis(q.s, t, false);
  q.s.allocation.opportunity = 'OPP-028@r1';
  assert.equal(gates(q).ok, false);
});
test('release requires separate reviewed decision and retains immutable historical approvals', () => {
  const q = fixture(),
    p = approve(q);
  assert.ok(proposeReallocation(q.s, p, 'Release capacity', 0).ok);
  assert.equal(authorized(q.s).length, 1);
  assert.equal(evaluateSunsetConditions(q.s, p).ok, false);
  assert.ok(createCommitmentProposal(q, true).ok);
  for (let i = 0; i < 2; i++) assert.ok(advanceProposal(q, selectedProposal(q.s)!).ok);
  assert.ok(reviewCommitment(q, selectedProposal(q.s)!, 'Approved', 'Release pilot hours').ok);
  assert.equal(authorized(q.s).length, 0);
  assert.equal(q.s.allocation.approved.length, 2);
  assert.equal(summary(q).allocatedMinutes, 3120);
  assert.equal(q.s.allocation.approved[0].slices[0].minutes, 1200);
});
test('an edited target cannot be silently handed off with the old authority', () => {
  const q = fixture(),
    p = approve(q),
    h = buildCommitmentReviewHandoff(q.s, p)!;
  setChild(q.s, key, 480, 'Validate');
  assert.equal(submitHandoff(q, h).ok, false);
});
test('new thesis references start at zero and reassignments require confirmation', () => {
  const q = fixture(),
    t = clone(chosen(q.s)!);
  t.id = '';
  t.title = 'Reframe the introduction';
  t.opportunities = ['OPP-054@r1', 'OPP-028@r1'];
  assert.equal(saveThesis(q.s, t, false).ok, false);
  assert.ok(saveThesis(q.s, t, true).ok);
  assert.equal(findChild(q.s.draft.allocation.plan, 'OPP-054@r1')?.minutes, 0);
  assert.equal(summary(q).allocatedMinutes, 3840);
});
test('equal inputs produce identical proposal, gates, decision and packet', () => {
  function simulate() {
    const q = fixture(),
      p = approve(q);
    return [p, q.s.decisions, buildCommitmentReviewHandoff(q.s, p)];
  }
  assert.deepEqual(simulate(), simulate());
});
