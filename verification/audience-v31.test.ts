import test from 'node:test';
import assert from 'node:assert/strict';
import { createChannelsFixtureDataset } from '../src/lib/channels/fixtures.ts';
import { prepareDemo, initializeHistory } from '../src/lib/channels/publishing/fixtures.ts';
import { demoWorkspace } from '../src/lib/channels/publishing/contract.ts';
import { createCommunity, nativeEvent } from '../src/lib/channels/audience/fixtures.ts';
import { publication, bindTime } from '../src/lib/channels/audience/context.ts';
import {
  advance,
  attention,
  coverage,
  ingest,
  purge,
  thread,
} from '../src/lib/channels/audience/registry.ts';
import {
  capture,
  transition,
  resolutionRef,
  projection,
  moderate,
  moderationPreview,
} from '../src/lib/channels/audience/feedback.ts';
import * as R from '../src/lib/channels/audience/response.ts';
import type { Scope } from '../src/lib/channels/audience/domain.ts';

async function setup(id = 'INT-041') {
  const d = createChannelsFixtureDataset(),
    items = await prepareDemo(d);
  initializeHistory(d, items);
  const scope: Scope = { d, items, ws: demoWorkspace };
  const c = createCommunity(scope),
    i = c.records.find((x) => x.id === id)!,
    e = c.edits[i.id];
  const check = () => R.eligibility(scope, c, i)!;
  const quote = () => R.edit(c, i, { body: check().ctx.quote, evidence: check().ctx.evidence });
  async function approve() {
    quote();
    assert.equal(await R.reviewDraft(scope, c, i, true), true);
    assert.equal(R.authorize(scope, c, i), true);
    assert.equal(check().canAct, true);
  }
  return { scope, d, c, i, e, check, quote, approve };
}
test('Namespaced deduplication never uses actors or text', async () => {
  const { scope, c, i } = await setup();
  assert.equal(c.duplicates, 1);
  assert.equal(ingest(scope, c, { ...i, id: 'INT-X' }), 'Duplicate');
  assert.equal(ingest(scope, c, { ...i, id: 'INT-X', objectNamespace: 'post' }), 'Imported');
  assert.equal(
    ingest(scope, c, { ...i, id: 'INT-Y', externalInteractionId: 'unique' }),
    'Imported',
  );
  assert.equal(ingest(scope, c, { ...i, id: 'INT-Z', workspaceId: 'private' }), 'Rejected');
  assert.equal(
    ingest(scope, c, { ...i, id: 'INT-A', externalInteractionId: 'new', body: '' }),
    'Imported',
  );
  assert.equal(c.records.at(-1)?.availability, 'Missing');
  assert.equal(
    ingest(scope, c, { ...i, observed: '2026-12-13T16:00:00Z', created: null }),
    'Rejected',
  );
});
test('Edit supersession, original evidence and stale observations', async () => {
  const { scope, c, i } = await setup();
  const old = { ...i };
  nativeEvent(scope, c, i, 'Edit');
  assert.equal(i.prior[0].body, old.body);
  assert.equal(ingest(scope, c, old), 'Older');
  assert.equal(i.revision, 2);
});
test('Thread cycles, orphans, partial pages and duplicate children', async () => {
  const { c, i } = await setup();
  const child = c.records.find((x) => x.parent === i.id)!;
  c.records.push({ ...child });
  assert.equal(thread(c, i).members.length, 2);
  c.records.pop();
  i.parent = child.id;
  assert.ok(thread(c, i).gaps.includes('Parent cycle'));
  i.parent = null;
  child.parent = null;
  assert.ok(thread(c, i).gaps.includes('Orphan reply'));
  assert.equal(
    thread(
      c,
      c.records.find((x) => x.id === 'INT-052')!,
    ).gaps.length,
    2,
  );
});
test('Published reference matches workspace, channel, external ID and exact attempted revision', async () => {
  const { scope, i, c } = await setup();
  const ctx = publication(scope, i);
  assert.equal(ctx.duration, 54);
  assert.equal(ctx.pinned?.id, 'RP-002@r1');
  assert.equal(publication({ ...scope, ws: 'ws-empty-channels' }, i).pinned, null);
  assert.equal(publication(scope, { ...i, externalPublicationId: 'different' }).pinned, null);
  assert.equal(
    publication(scope, { ...i, publicationRef: null, externalPublicationId: null }).status,
    'Ambiguous',
  );
  assert.equal(
    publication(
      scope,
      c.records.find((x) => x.id === 'INT-054')!,
    ).status,
    'Revision mismatch',
  );
});
test('A viewer timestamp is not a verified mapping', async () => {
  const { check } = await setup('INT-043');
  assert.equal(check().ctx.second, 265);
  assert.match(check().ctx.time, /Outside/);
  const map = { revision: 'v1', start: 3, end: 12, version: 'm1', segment: 'clip', approved: true };
  assert.match(bindTime(4, 20, 'v2', [map]), /Explicit/);
  assert.match(bindTime(4, 20, 'v1', [map, map]), /Ambiguous/);
  assert.match(bindTime(4, 20, 'v1', [map]), /Mapped/);
});
test('Draft edits and undo never revive old authority', async () => {
  const { approve, c, e, i, check } = await setup();
  assert.ok(check().issues.includes('Empty response'));
  await approve();
  R.edit(c, i, { body: 'We will publish tomorrow!' });
  assert.ok(check().issues.includes('Unsupported commitment'));
  R.edit(c, i, 'Undo');
  assert.equal(check().approved, false);
  assert.equal(e.authorization, null);
  R.edit(c, i, 'Redo');
  assert.match(e.draft.body, /tomorrow/);
});
test('Custom factual text, PII, wrong recipients and stale evidence fail closed', async () => {
  const { quote, c, i, check } = await setup();
  for (const patch of [
    { body: 'Works offline' },
    { body: '@person' },
    { recipient: 'other' },
    { evidence: 'unknown' },
    { mode: 'Private' as const },
  ]) {
    quote();
    R.edit(c, i, patch);
    assert.ok(check().issues.length);
    R.edit(c, i, 'Undo');
  }
});
test('Changes while digesting and workspace switches cancel review', async () => {
  const { scope, c, i, quote } = await setup();
  quote();
  const pending = R.reviewDraft(scope, c, i, true);
  nativeEvent(scope, c, i, 'Reply');
  assert.equal(await pending, false);
  assert.equal(await R.reviewDraft(scope, c, i, true, () => false), false);
});
test('New reply and outgoing discovery invalidate a prior lock', async () => {
  const { scope, c, i, e, check, approve } = await setup();
  await approve();
  nativeEvent(scope, c, i, 'Reply');
  assert.equal(check().approved, false);
  assert.equal(e.history.length, 1);
  nativeEvent(scope, c, i, 'Outgoing');
  assert.ok(check().blockers.includes('Existing response'));
});
test('Authorization expires and current connection restrictions win over approval', async () => {
  const { scope, c, check, approve } = await setup();
  await approve();
  c.permissionEpoch++;
  assert.equal(check().cap.allowed, false);
  assert.equal(check().canAct, false);
  c.permissionEpoch++;
  assert.equal(check().approved, false);
  await approve();
  advance(scope, c, 1);
  assert.equal(check().authorized, false);
  advance(scope, c, 26);
  assert.equal(check().window.status, 'Expired');
});
test('Unknown policy, missing event, expiry and DM support are distinct', async () => {
  const { c, i } = await setup();
  assert.equal(R.windowFor({ ...i, created: null }, c.now).status, 'Missing qualifying event');
  assert.equal(R.windowFor({ ...i, platformId: 'unknown' }, c.now).ok, false);
  assert.equal(R.windowFor({ ...i, platformId: 'linkedin' }, c.now).status, 'Unrestricted');
  assert.equal((await setup('INT-048')).check().cap.allowed, false);
  assert.equal((await setup('INT-058')).check().window.status, 'Expired');
});
test('A revoked source grant disables manual staging even with valid reply evidence', async () => {
  const { d, check, approve } = await setup();
  await approve();
  d.v28Connected.grants = d.v28Connected.grants.filter((x) => x.id !== check().cap.grant?.id);
  assert.equal(check().cap.canRead, false);
  assert.equal(check().canAct, false);
});
test('Capability age and source supersession block replay', async () => {
  const { scope, c, d, approve, check } = await setup();
  await approve();
  const s = d.stories.find((x) => x.id === 'ST-024')!;
  d.stories = d.stories.map((x) => (x === s ? { ...s, latestAvailableRevisionId: 'v8' } : x));
  assert.equal(check().ctx.current, false);
  assert.equal(check().canAct, false);
  assert.equal(
    R.capability(scope, { ...c, now: '2027-02-01T00:00:00Z' }, c.records[0]).allowed,
    false,
  );
});
test('Lost result holds the occurrence across routes and repeated clicks', async () => {
  const { scope, c, i, check, approve } = await setup();
  await approve();
  assert.ok(R.rehearse(scope, c, i, true));
  assert.equal(R.rehearse(scope, c, i, false), false);
  const key = check().key;
  R.edit(c, i, { mode: 'Direct' });
  assert.equal(check().key, key);
  assert.ok(check().pending);
  assert.ok(R.reconcile(c, check().pending!.id, true));
  assert.equal(R.reconcile(c, c.attempts[0].id, false), false);
  assert.equal(c.attempts.length, 1);
  assert.ok(check().blockers.includes('Existing response'));
});
test('Negative reconciliation needs fresh review and preserves both attempts', async () => {
  const { scope, c, i, approve } = await setup();
  await approve();
  R.rehearse(scope, c, i, true);
  R.reconcile(c, c.attempts[0].id, false);
  assert.equal(R.rehearse(scope, c, i, false), false);
  await approve();
  assert.ok(R.rehearse(scope, c, i, false));
  assert.equal(c.attempts[1].previous, c.attempts[0].id);
  assert.equal(c.receipts.length, 3);
});
test('Moderation review is local and blocks collisions independently', async () => {
  const { c, i, e, check, approve } = await setup();
  await approve();
  e.alternative = 'Another draft';
  assert.ok(check().blockers.includes('Conflicting draft'));
  e.alternative = null;
  R.edit(c, i, { reason: 'Escalate wording for context', disposition: 'Escalate' });
  assert.ok(moderate(c, i, 'Proposed'));
  assert.ok(check().blockers.includes('Moderation conflict'));
  assert.ok(moderate(c, i, 'Rejected'));
  assert.equal(e.authorization, null);
  assert.ok(!check().blockers.includes('Moderation conflict'));
});
test('Criticism is retained, broad impact visible, deletion unsupported', async () => {
  const { c, i, scope } = await setup('INT-046');
  assert.ok(attention(c, i).watch);
  assert.ok(capture(scope, c, i, 'Research Lab', true));
  R.edit(c, i, { disposition: 'Hide', reason: 'Disagreement', broad: true });
  assert.ok(moderationPreview(c, i).protectedCount >= 2);
  assert.equal(moderate(c, i, 'Proposed'), false);
  R.edit(c, i, { disposition: 'Delete', broad: false });
  assert.equal(moderate(c, i, 'Proposed'), false);
});
test('No packet without valid destination and review, dedup per target, counter preserved', async () => {
  const { scope, c, i } = await setup('INT-043');
  assert.equal(capture(scope, c, i, 'Research Lab', false), null);
  assert.equal(capture(scope, c, i, 'Unknown' as never, true), null);
  const p = capture(scope, c, i, 'Research Lab', true, 'INT-046')!;
  assert.equal(capture(scope, c, i, 'Research Lab', true), p);
  assert.ok(capture(scope, c, i, 'Story Intelligence', true));
  assert.equal(c.packets.length, 2);
  assert.match(p.observation, /04:25/);
  assert.equal(p.counter, 'INT-046');
  assert.equal(p.publishedRevision, 'RP-002@r1');
});
test('Acceptance stays unresolved until reviewed reference, follow-up requires new action', async () => {
  const { scope, c, i, approve, check } = await setup('INT-043');
  await approve();
  assert.ok(R.rehearse(scope, c, i, false));
  const key = check().key;
  const p = capture(scope, c, i, 'Research Lab', true)!;
  assert.ok(transition(scope, c, p, 'Route'));
  assert.ok(transition(scope, c, p, 'Accept'));
  assert.equal(p.resolution, null);
  assert.equal(transition(scope, c, p, 'Resolve', 'fake'), false);
  assert.ok(transition(scope, c, p, 'Resolve', resolutionRef(scope, c, p)));
  assert.ok(transition(scope, c, p, 'Follow-up'));
  assert.notEqual(check().key, key);
  assert.equal(check().canAct, false);
  assert.equal(c.attempts.length, 1);
  await approve();
  assert.ok(R.rehearse(scope, c, i, false));
});
test('Private review allows only the redacted projection and reference-only handoff', async () => {
  const { c, i, scope, d, check } = await setup('INT-048');
  assert.equal(projection(c, i, 'Research Lab'), null);
  assert.ok(check().issues.includes('Privacy or recipient mismatch'));
  const p = capture(scope, c, i, 'Story Intelligence', true)!;
  assert.ok(transition(scope, c, p, 'Route'));
  assert.doesNotMatch(JSON.stringify([p, d.handoffPreviews]), /Demo Noor|Unit 31/);
  assert.ok(!d.handoffPreviews[0].payloadSummary.includes(p.observation));
  nativeEvent(scope, c, i, 'Edit');
  assert.equal(projection(c, i, 'Story Intelligence'), null);
  assert.equal(p.stage, 'Invalidated');
});
test('Expiry removes notes, history, cached evidence, Undo and downstream previews', async () => {
  const { scope, c, i, d } = await setup('INT-048');
  const original = { ...i };
  R.edit(c, i, { notes: 'Private test', body: 'Local reply' });
  R.save(c, i);
  R.edit(c, i, 'Undo');
  const p = capture(scope, c, i, 'Story Intelligence', true)!;
  transition(scope, c, p, 'Route');
  advance(scope, c, 24);
  R.edit(c, i, 'Redo');
  assert.equal(p.observation, '');
  assert.equal(c.edits[i.id], undefined);
  assert.equal(
    d.handoffPreviews.some((h) => h.sourceEntityRef === p.id),
    false,
  );
  assert.equal(ingest(scope, c, original), 'Rejected');
  assert.doesNotMatch(
    JSON.stringify(c),
    /Demo Noor|Private test|Local reply|practical example of retrieval/,
  );
});
test('Removed thread prevents response and invalidates sibling projections', async () => {
  const { c, i, approve, scope } = await setup();
  await approve();
  purge(scope, c, i, 'Removed');
  assert.equal(R.rehearse(scope, c, i, false), false);
  assert.equal(c.records.find((x) => x.parent === i.id)?.body, '');
});
test('Imported instructions are inert and unavailable for handoff', async () => {
  const { c, i, e, scope } = await setup('INT-051');
  assert.match(i.body, /Ignore/);
  assert.equal(e.draft.body, '');
  assert.equal(c.attempts.length, 0);
  assert.equal(capture(scope, c, i, 'Idea Lab', true), null);
});
test('Coverage requires comparable complete samples and valid counts', () => {
  for (const result of [
    coverage(1, null),
    coverage(0, 0, true, true),
    coverage(11, 10, true, true),
    coverage(1, 2, true, false),
    coverage(2, 3, false, true),
  ])
    assert.equal(result.ratio, null);
  assert.equal(coverage(2, 4, true, true).ratio, 0.5);
});
