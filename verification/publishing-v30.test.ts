import test from 'node:test';
import assert from 'node:assert/strict';
import { createChannelsFixtureDataset } from '../src/lib/channels/fixtures.ts';
import {
  buildDistributionIntent,
  resolvePrerequisiteState,
} from '../src/lib/channels/distribution-v29-engine.ts';
import * as C from '../src/lib/channels/publishing/contract.ts';
import * as E from '../src/lib/channels/publishing/evidence.ts';
import * as R from '../src/lib/channels/publishing/repository.ts';
import { prepareDemo, initializeHistory } from '../src/lib/channels/publishing/fixtures.ts';
const ws = C.demoWorkspace;
async function setup(route: C.Payload['route'] = 'direct') {
  const d = createChannelsFixtureDataset(),
    items = await prepareDemo(d);
  initializeHistory(d, items);
  const now = d.evaluationClockIso,
    src = items[1].head.payload;
  const payload = { ...src, route, occurrence: 'DEMO/new', window: R.localWindow(d, route) };
  const item = R.createRelease(
    'RP-008',
    'REL-024',
    'New short',
    await C.revision('RP-008', payload, null, now),
    true,
  );
  const read = () => R.inspect(d, item, ws);
  const approve = () => {
    R.lock(d, item, ws);
    R.authorize(d, item, ws);
  };
  const start = () => R.dispatch(d, item, ws);
  const step = (k: E.Step) => R.deliver(d, item, ws, k);
  return { d, items, now, item, read, approve, start, step };
}

test('The demonstration is isolated from Distribution and derives all totals', async () => {
  const { d, items } = await setup(),
    rows = items.map((i) => R.inspect(d, i, ws));
  assert.deepEqual(
    rows.map((x) => x.stage),
    ['Processing', 'Verified', 'Draft', 'Manual', 'Approval', 'Verified', 'Reconcile'],
  );
  assert.equal(d.v29Distribution.intentPayloads.length, 0);
  assert.equal(d.v29Distribution.plans[0].status, 'under-review');
  assert.ok(rows[2].checks.blockers.some((x) => x.gate === 'Rights'));
  assert.ok(rows[3].checks.blockers.some((x) => x.gate === 'Metadata'));
  assert.equal(R.portfolio(rows).verified, 2);
  assert.equal(R.portfolio(rows).unknown, 1);
  assert.equal(R.portfolio(rows).records, 2);
  assert.equal(R.portfolio([]).state, 'Empty');
  d.v29Distribution.plans = [];
  assert.deepEqual(await prepareDemo(d), []);
});

test('A real V29 payload must be handed off, current, correctly scoped, approved and never authorize publishing', async () => {
  const { d, items, now } = await setup();
  const v = d.v29Distribution,
    binding = v.bindings.find((b) => b.id === 'DB-001')!;
  const plan = { ...v.plans[0], status: 'approved' as const };
  const variant = v.contentFamilyVariants.find(
    (x) => x.revisionId === binding.contentVariantRevisionRef,
  )!;
  const intent = buildDistributionIntent({
    plan,
    binding,
    variant,
    wave: v.waves.find((w) => w.id === binding.waveRef),
    bindingResolution: C.routeEvidence(d, items[0].head.payload.intent, now)!,
    prerequisiteState: resolvePrerequisiteState({
      binding,
      dependencies: v.dependencies,
      publications: d.publicationRecords,
    }),
    validationDecision: {
      outcome: 'planning-ready',
      reasonCodes: [],
      summary: 'Fixture review',
      evidenceRefs: [],
      affectedEntities: [],
      recommendedRemediation: [],
      limitations: [],
    },
    clockIso: now,
  })!;
  assert.ok(C.intentIssue(d, undefined, ws));
  await assert.rejects(R.intake(d, intent, ws, 'IN-1'));
  v.intentPayloads = [intent];
  const event = {
    id: 'E',
    kind: 'handed-off' as const,
    intentRef: intent.id,
    evidenceRefs: [],
    reason: null,
    occurredAt: now,
  };
  v.intentEvents = [event];
  await assert.rejects(R.intake(d, intent, ws, 'IN-1'), /Approve/);
  v.plans[0] = plan;
  await assert.rejects(R.intake(d, intent, 'foreign', 'IN-1'));
  const incoming = await R.intake(d, intent, ws, 'IN-1');
  const check = () => R.inspect(d, incoming, ws);
  assert.equal(check().authority, 'Not requested');
  assert.equal(check().p.occurrence, binding.occurrenceRef);
  assert.ok(check().checks.blockers.some((c) => c.gate === 'Schedule'));
  const slot = d.calendarEvents.find((c) => c.id === intent.calendarRequestRef)!;
  const updated = { ...slot, normalizedUtcIso: now };
  d.calendarEvents = d.calendarEvents.map((c) => (c === slot ? updated : c));
  const manual = await R.intake(d, intent, ws, 'IN-2');
  R.saveDraft(
    manual,
    await R.edit(
      manual,
      { route: 'manual', window: { ...manual.head.payload.window, owner: 'manual' } },
      now,
    ),
  );
  R.lock(d, manual, ws);
  R.authorize(d, manual, ws);
  R.dispatch(d, manual, ws);
  assert.equal(R.inspect(d, manual, ws).stage, 'Manual');
  const manifest = R.passport(d, manual);
  assert.deepEqual(manifest.available, ['release-manifest.json']);
  assert.ok(manifest.missingFiles.length > 0);
  R.deliver(d, manual, ws, 'acknowledged');
  R.deliver(d, manual, ws, 'attested', {
    values: {
      destination: binding.destinationChannelRef,
      visibility: manual.head.payload.visibility,
      publishedAt: now,
    },
    support: 'user receipt',
  });
  assert.equal(R.inspect(d, manual, ws).report?.outcome, 'User confirmed');
  assert.equal(R.inspect(d, manual, ws).analyze, null);
  R.observe(d, manual, ws);
  assert.equal(R.inspect(d, manual, ws).analyze?.externalId, 'SYN-IN-2');
  assert.equal(R.inspect(d, manual, ws).records.length, 1);
  v.intentEvents.push({ ...event, id: 'E2', kind: 'invalidated' });
  assert.ok(check().checks.blockers.some((c) => c.gate === 'Distribution'));
  await assert.rejects(R.intake(d, intent, ws, 'IN-3'), /invalidated/);
});

test('Canonical SHA-256 retains attachment and thread order and ignores object key order and notes', async () => {
  const { item } = await setup(),
    p = item.head.payload;
  assert.match(item.head.fingerprint, /^[a-f0-9]{64}$/);
  item.note = 'مراجعة '.repeat(250) + ' Review'.repeat(250);
  const reordered = Object.fromEntries(Object.entries(p).reverse()) as C.Payload;
  assert.equal(await C.fingerprint(reordered), item.head.fingerprint);
  const a = { ...p, media: [...p.media, { ...p.media[0], ref: 'second' }] };
  assert.notEqual(
    await C.fingerprint(a),
    await C.fingerprint({ ...a, media: [...a.media].reverse() }),
  );
  assert.notEqual(
    await C.fingerprint({ ...p, format: { kind: 'thread', segments: ['1', '2'] } }),
    await C.fingerprint({ ...p, format: { kind: 'thread', segments: ['2', '1'] } }),
  );
  assert.throws(() => C.canonical([Infinity]));
  assert.throws(() => C.canonical([undefined]));
});
test('Material change freezes prior revision, invalidates authority and supports draft-only Undo/Redo', async () => {
  const { item, d, approve, now, read } = await setup();
  approve();
  const old = item.head,
    auth = read().auth;
  assert.throws(() => {
    old.payload.visibility = 'unlisted';
  });
  assert.throws(() => R.saveDraft(item, old));
  item.head = await R.edit(item, { visibility: 'unlisted' }, now);
  item.locked = false;
  assert.notEqual(item.head.fingerprint, old.fingerprint);
  assert.equal(read().authority, 'Revision mismatch');
  assert.equal(item.head.previous, old.id);
  assert.ok(
    C.diff(C.material(old.payload), C.material(item.head.payload)).some(
      (x) => x.path === 'visibility',
    ),
  );
  const changed = await R.edit(
    item,
    { metadata: { ...old.payload.metadata, caption: 'تغيير المحتوى' } },
    now,
  );
  R.saveDraft(item, changed);
  assert.equal(read().checks.contentReady, false);
  R.travel(item);
  assert.equal(read().checks.contentReady, true);
  R.travel(item, true);
  assert.equal(item.head, changed);
  R.travel(item);
  R.lock(d, item, ws);
  R.travel(item);
  assert.equal(item.history[0], old);
  assert.ok(d.authorizations.includes(auth!));
  assert.equal(item.head.number, 2);
  assert.equal(read().eligible, false);
});
test('Local eligibility is independent per package and rechecked at dispatch', async () => {
  const { d, item, approve, read, start, items } = await setup();
  assert.equal(read().checks.contentReady, true);
  assert.equal(read().eligible, false);
  assert.ok(
    read().checks.rows.some((c) => c.gate === 'Digest' && c.outcome === 'warn' && !c.mandatory),
  );
  approve();
  assert.equal(read().eligible, true);
  assert.equal(R.inspect(d, items[4], ws).authority, 'Not requested');
  for (const risk of R.risks.filter((x) => !['Clear', 'Changed proof policy'].includes(x))) {
    item.risk = risk;
    assert.equal(read().eligible, false, risk);
    assert.throws(start, /held/);
  }
  item.risk = 'Clear';
  item.held = true;
  assert.throws(start);
  item.held = false;
  assert.throws(() => R.dispatch(d, item, 'other'));
  assert.equal(item.attempts.length, 0);
  d.rightsRecords = [];
  assert.equal(read().eligible, false);
  assert.throws(start);
});
test('Unapproved media, stale destination, absent sources, withdrawn assets and missing requirements block', async () => {
  for (const gate of ['Identity', 'Source', 'Media', 'Metadata', 'Platform']) {
    const { item, d, read, approve, start } = await setup();
    approve();
    if (gate === 'Identity') d.accounts = [];
    if (gate === 'Source') d.stories = [];
    if (gate === 'Media') d.assets = d.assets.map((x) => ({ ...x, withdrawn: true }));
    if (gate === 'Metadata') d.metadataSnapshots = [];
    if (gate === 'Platform') d.platformRequirements = [];
    assert.ok(
      read().checks.blockers.some((x) => x.gate === gate),
      gate,
    );
    if (gate === 'Media') assert.ok(R.passport(d, item).unavailableInFixture.length);
    assert.throws(start);
  }
});
test('Approval is scoped to action, mode, destination, fingerprint, schedule and expiry', async () => {
  const { item, now, approve, read } = await setup();
  approve();
  const a = read().auth!;
  for (const patch of [
    { destinationChannelRef: 'wrong' },
    { releaseFingerprint: 'old' },
    { action: 'retry' as const },
    { deliveryMode: 'manual' as const },
    { constraint: 'changed' },
    { expiresAt: now },
    { revoked: true },
    { workspace: 'foreign' },
  ]) {
    assert.notEqual(
      C.approval({ ...a, ...patch }, item.head, now, 'publish', 'Clear'),
      'Applicable',
    );
  }
  const revised = await R.edit(
    item,
    { window: { ...item.head.payload.window, end: '2026-12-16T01:00:00Z' } },
    now,
  );
  assert.notEqual(revised.fingerprint, item.head.fingerprint);
});
test('Deadlines are strict UTC, grace is bounded and ambiguous ownership fails closed', async () => {
  const { item, now } = await setup(),
    w = item.head.payload.window;
  assert.equal(C.deadline(w, now), '');
  assert.ok(C.deadline(w, w.end));
  assert.ok(C.deadline({ ...w, owner: 'unknown' }, now));
  assert.ok(C.deadline({ ...w, end: '2026-02-30T01:00:00Z' }, now));
  assert.ok(C.deadline({ ...w, open: '2026-01-01' }, now));
  const grace = { ...w, policy: 'grace' as const, graceSeconds: 10 };
  assert.equal(C.deadline(grace, w.end), '');
  assert.ok(C.deadline(grace, new Date(C.utc(w.end) + 10000).toISOString()));
});
test('Double-click and parallel local claims fail closed, including route changes after lost response', async () => {
  const { d, item, items, read, approve, start, step, now } = await setup();
  R.insert(items, item, ws);
  assert.throws(() => R.insert(items, { ...item, id: 'second' }, ws));
  assert.throws(() => R.insert([], item, 'wrong'));
  approve();
  start();
  assert.throws(start);
  assert.equal(item.attempts.length, 1);
  assert.throws(() => step('processing'));
  step('unknown');
  const prev = item.head;
  const changed = await C.revision(
    item.id,
    { ...prev.payload, route: 'manual', adapter: 'other', visibility: 'restricted' },
    prev,
    now,
  );
  assert.equal(E.operationKey(prev), E.operationKey(changed));
  item.head = changed;
  item.locked = false;
  assert.equal(read().occupied, true);
  assert.throws(() => R.lock(d, item, ws));
  assert.throws(start);
  R.observe(d, item, ws);
  assert.equal(read().report?.revision, prev.id);
  assert.equal(read().hasProof, false);
  assert.equal(read().verifiedObservation, true);
  assert.equal(read().analyze, null);
  assert.equal(read().stage, 'Draft');
  R.restoreLocked(item);
  assert.equal(read().hasProof, true);
  assert.equal(read().eligible, false);
  assert.equal(read().records[0].releasePackageRevisionRef, prev.id);
  assert.equal(read().report?.outcome, 'Verified within scope');
  assert.throws(start);
});
test('Independent occurrences do not replay a successful release or let unknown outcomes retry', async () => {
  const { item, items, d, start, step, read, approve } = await setup();
  assert.notEqual(E.operationKey(item.head), E.operationKey(items[1].head));
  assert.throws(() => R.dispatch(d, items[1], ws));
  approve();
  start();
  step('uploading');
  step('upload complete');
  assert.equal(read().records.length, 0);
  step('failed');
  assert.equal(read().eligible, false);
  assert.throws(start);
  assert.throws(() => step('absence confirmed'));
  R.deliver(d, item, ws, 'absence confirmed', { support: 'fixture failure report' });
  assert.equal(read().action, 'retry');
  assert.equal(read().authority, 'Scope mismatch');
  assert.throws(start);
  R.authorize(d, item, ws);
  start();
  assert.equal(item.attempts.length, 2);
  assert.equal(item.attempts[1].previous, item.attempts[0].id);
  assert.equal(item.attempts[1].operation, item.attempts[0].operation);
  assert.equal(R.inspect(d, items[1], ws).hasProof, true);
  step('unknown');
  assert.throws(start);
  R.observe(d, item, ws);
  assert.equal(read().hasProof, true);
  assert.equal(read().records.length, 1);
  assert.throws(start);
});
test('Unknown byte totals, invalid progress and out-of-order evidence stay inspectable', async () => {
  for (const pair of [
    [0, 0],
    [4, null],
    [null, 4],
    [1, -1],
    [-1, 4],
    [100, 99],
    [Infinity, 20],
    [1.5, 5],
  ]) {
    assert.equal(E.progress(pair[0], pair[1]), null);
  }
  assert.equal(E.progress(54, 75), 72);
  const { items, d } = await setup(),
    item = items[1],
    len = item.events.length;
  const last = item.events.at(-1)!;
  R.replayReceipt(d, item, ws, false);
  assert.equal(item.events.length, len);
  R.replayReceipt(d, item, ws, true);
  assert.equal(item.events.length, len + 1);
  assert.equal(R.inspect(d, item, ws).hasProof, true);
  assert.equal(E.reduceEvents(item.events.toReversed()).last?.id, last.id);
  assert.ok(E.reduceEvents([...item.events, { ...last, kind: 'failed' }]).conflict);
  assert.ok(E.reduceEvents([{ ...last, occurred: null }]).conflict);
  assert.equal(item.reports.length, 1);
});
test('A local hold leaves active attempts intact and completion after cancellation is visible', async () => {
  const { d, items } = await setup(),
    item = items[0];
  item.held = true;
  assert.equal(R.inspect(d, item, ws).flow.state, 'processing');
  R.deliver(d, item, ws, 'cancel requested');
  assert.throws(() => R.dispatch(d, item, ws));
  R.observe(d, item, ws);
  const x = R.inspect(d, item, ws);
  assert.equal(x.flow.afterCancel, true);
  assert.equal(x.records.length, 1);
  assert.equal(x.eligible, false);
  assert.equal(x.hasProof, true);
  assert.throws(() => R.deliver(d, items[3], ws, 'cancel requested'));
});
test('Scope requires external identity, correct destination, audience, time, visibility and format', async () => {
  const { items } = await setup(),
    item = items[1],
    r = item.head,
    last = item.events.at(-1)!;
  const compare = (change: Partial<E.Observation>) =>
    E.proof(r, { ...last, values: { ...last.values, ...change } }).outcome;
  for (const change of [
    { externalId: '' },
    { title: undefined },
    { audience: undefined },
    { caption: undefined },
    { duration: null },
  ]) {
    assert.equal(compare(change), 'Insufficient evidence');
  }
  assert.equal(compare({ visibility: 'unlisted' }), 'Mismatch');
  assert.equal(compare({ destination: 'other' }), 'Mismatch');
  assert.equal(compare({ format: 'wrong' }), 'Mismatch');
  assert.equal(compare({ publishedAt: '2026-02-30T00:00:00Z' }), 'Mismatch');
  assert.equal(
    compare({ duration: last.values.duration! + 1, description: undefined }),
    'Verified within scope',
  );
  assert.equal(compare({ duration: last.values.duration! + 2 }), 'Mismatch');
  assert.equal(E.proof(r, last, true).outcome, 'Revalidation required');
  assert.match(E.proof(r, last).scope.limitation, /bytes/);
});
test('Attestation logs wrong destination as a discrepancy. A reported outcome alone never grants verification', async () => {
  const { d, item, approve, start, now, read } = await setup('manual');
  approve();
  start();
  assert.throws(() => R.deliver(d, item, ws, 'attested'));
  const values = { destination: 'wrong', visibility: 'public' as const, publishedAt: now };
  R.deliver(d, item, ws, 'attested', { values, support: 'operator note' });
  assert.equal(read().report?.outcome, 'Mismatch');
  assert.equal(read().records[0].verificationState, 'user-reported');
  assert.equal(read().hasProof, false);
  assert.throws(start);
});
test('Multiple external identities force reconciliation, without multiplying repeated records', async () => {
  const { d, items } = await setup(),
    item = items[1];
  R.observe(d, item, ws, { externalId: 'DUP' });
  R.observe(d, item, ws, { externalId: 'DUP' });
  const x = R.inspect(d, item, ws);
  assert.equal(x.flow.conflict, true);
  assert.equal(x.records.length, 2);
  assert.equal(x.stage, 'Reconcile');
  assert.equal(x.analyze, null);
  assert.ok(x.records.every((r) => r.reconciliationState === 'required'));
  assert.throws(() => R.dispatch(d, item, ws));
  const id = R.escalate(d, item, ws);
  R.escalate(d, item, ws);
  assert.equal(d.incidents.filter((i) => i.id === id).length, 1);
});
test('Partial five-post thread saves three records and locks uncertain or dependent posts', async () => {
  const { d, items } = await setup(),
    item = items[4];
  R.partialFixture(d, item, ws);
  const x = R.inspect(d, item, ws);
  assert.equal(x.flow.state, 'partial');
  assert.equal(x.records.length, 3);
  assert.ok(x.records.every((r) => r.verificationState === 'pending'));
  assert.equal(x.eligible, false);
  assert.equal(x.analyze, null);
  assert.throws(() => R.deliver(d, item, ws, 'absence confirmed', { support: 'absent' }));
  assert.throws(() => R.dispatch(d, item, ws));
  assert.throws(() => R.partialFixture(d, item, ws));
  assert.equal(R.portfolio(items.map((i) => R.inspect(d, i, ws))).records, 5);
  assert.equal(x.units[3].status, 'Unknown · reconcile');
  assert.equal(x.units[4].status, 'Hold for prior post');
  R.reconcileComponent(d, item, ws);
  const recovered = R.inspect(d, item, ws);
  assert.equal(recovered.units[4].status, 'Review authorization');
  assert.equal(recovered.records.length, 4);
  assert.throws(() => R.reconcileComponent(d, item, ws));
  assert.throws(() => R.dispatch(d, item, ws));
});
test('Mismatch, rights withdrawal, correction and withdrawal preserve negative and positive history', async () => {
  const { d, items } = await setup(),
    item = items[1];
  const prior = item.reports[0],
    authCount = d.authorizations.length;
  R.observe(d, item, ws, { visibility: 'unlisted' });
  assert.equal(R.inspect(d, item, ws).stage, 'Reconcile');
  assert.equal(R.inspect(d, item, ws).report?.outcome, 'Mismatch');
  R.propose(d, item, ws, 'Change visibility', 'Reported mismatch', 'Restore reviewed visibility');
  assert.equal(item.proposals[0].requiresSeparateAuthorization, true);
  assert.equal(
    R.correctionPreview(d, R.inspect(d, item, ws), 'Withdraw publication').support,
    'Restricted or unsupported',
  );
  R.decideProposal(d, item, ws, item.proposals[0].id, 'Reviewed');
  assert.throws(() => R.decideProposal(d, item, ws, item.proposals[0].id, 'Rejected'));
  assert.equal(item.proposals[0].state, 'Draft');
  assert.equal(item.proposalReviews[0].state, 'Reviewed');
  assert.equal(d.authorizations.length, authCount);
  assert.equal(item.head.payload.visibility, 'public');
  item.risk = 'Revoked rights';
  assert.ok(R.inspect(d, item, ws).checks.blockers.some((c) => c.gate === 'Rights'));
  R.deliver(d, item, ws, 'withdrawn', { values: item.events.at(-1)?.values });
  assert.equal(R.inspect(d, item, ws).records[0].publicationOutcome, 'removed');
  assert.equal(R.inspect(d, item, ws).analyze, null);
  assert.equal(item.reports[0], prior);
  assert.equal(item.reports.length, 3);
  assert.throws(() => R.dispatch(d, item, ws));
});

test('CAL-01 Slice 0.1: Publishing V30 blocks stale schedule changes, invalid zones and preserves historical receipts across revisions', async () => {
  const { d, items, now } = await setup();
  const v = d.v29Distribution;
  const binding = v.bindings.find((b) => b.id === 'DB-001')!;
  const plan = { ...v.plans[0], status: 'approved' as const };
  v.plans[0] = plan;
  const variant = v.contentFamilyVariants.find(
    (x) => x.revisionId === binding.contentVariantRevisionRef,
  )!;
  const intent = buildDistributionIntent({
    plan,
    binding,
    variant,
    wave: v.waves.find((w) => w.id === binding.waveRef),
    bindingResolution: C.routeEvidence(d, items[0].head.payload.intent, now)!,
    prerequisiteState: resolvePrerequisiteState({
      binding,
      dependencies: v.dependencies,
      publications: d.publicationRecords,
    }),
    validationDecision: {
      outcome: 'planning-ready',
      reasonCodes: [],
      summary: 'CAL-01 Slice 0.1 review',
      evidenceRefs: [],
      affectedEntities: [],
      recommendedRemediation: [],
      limitations: [],
    },
    clockIso: now,
  })!;
  v.intentPayloads = [intent];
  v.intentEvents = [
    {
      id: 'E-CAL01',
      kind: 'handed-off',
      intentRef: intent.id,
      evidenceRefs: [],
      reason: null,
      occurredAt: now,
    },
  ];
  // Move CAL-EVT-204 to open at `now` so RP-CAL-1 can lock & authorize on exact pinned window snapshot
  const origSlot = d.calendarEvents.find((c) => c.id === 'CAL-EVT-204')!;
  d.calendarEvents = d.calendarEvents.map((c) =>
    c.id === 'CAL-EVT-204' ? { ...c, normalizedUtcIso: now } : c,
  );
  const rel = await R.intake(d, intent, ws, 'RP-CAL-1');
  R.lock(d, rel, ws);
  R.authorize(d, rel, ws);
  const r1 = rel.head;
  const auth1 = R.inspect(d, rel, ws).auth!;
  assert.equal(R.inspect(d, rel, ws).eligible, true);

  // 1. Direct saveDraft on locked release MUST throw
  const forged = await R.edit(
    rel,
    { window: { ...r1.payload.window, end: '2026-12-15T01:00:00Z' } },
    now,
  );
  assert.throws(() => R.saveDraft(rel, forged), /Locked revision/);

  // 2. External Calendar window mutation after authorization MUST immediately block Schedule gate & dispatch without rewriting r1 snapshot or auth1
  d.calendarEvents = d.calendarEvents.map((c) =>
    c.id === 'CAL-EVT-204' ? { ...c, normalizedUtcIso: '2026-12-14T15:00:00Z' } : c,
  );
  const afterCalMove = R.inspect(d, rel, ws);
  assert.equal(afterCalMove.eligible, false);
  assert.ok(afterCalMove.checks.blockers.some((b) => b.gate === 'Schedule'));
  assert.equal(rel.head.payload.window.open, now);
  assert.equal(auth1.releaseFingerprint, r1.fingerprint);
  assert.throws(() => R.dispatch(d, rel, ws), /Schedule/);

  // 3. Invalid IANA timezone on window MUST fail closed in Schedule gate (D4)
  d.calendarEvents = d.calendarEvents.map((c) =>
    c.id === 'CAL-EVT-204' ? { ...origSlot, normalizedUtcIso: now, timezone: 'Mars/Olympus' } : c,
  );
  const invalidZoneDraft = await R.edit(
    rel,
    { window: { ...r1.payload.window, zone: 'Mars/Olympus' } },
    now,
  );
  rel.head = invalidZoneDraft;
  rel.locked = false;
  const badZoneInspect = R.inspect(d, rel, ws);
  assert.ok(
    badZoneInspect.checks.blockers.some(
      (b) => b.gate === 'Schedule' && b.reason.includes('Invalid IANA timezone'),
    ),
  );
  assert.equal(badZoneInspect.authority, 'Revision mismatch');

  // 4. Branching a new revision with valid updated window requires fresh authorization; stale auth1 cannot transfer
  d.calendarEvents = d.calendarEvents.map((c) =>
    c.id === 'CAL-EVT-204' ? { ...origSlot, normalizedUtcIso: now } : c,
  );
  const validR2 = await R.edit(
    rel,
    {
      window: {
        ...r1.payload.window,
        end: new Date(C.utc(now) + 2 * 3600000).toISOString(),
      },
    },
    now,
  );
  rel.head = validR2;
  rel.locked = false;
  R.lock(d, rel, ws);
  assert.equal(R.inspect(d, rel, ws).authority, 'Revision mismatch');
  assert.throws(() => R.dispatch(d, rel, ws), /Authorization/);
  R.authorize(d, rel, ws);
  assert.equal(R.inspect(d, rel, ws).eligible, true);
  assert.equal(rel.history[0].id, r1.id);
  assert.equal(rel.history[0].fingerprint, r1.fingerprint);

  // 5. Historical delivery receipts, publishedAt & verification proof remain strictly preserved on verified release
  const verifiedItem = items[1];
  const beforeRec = R.inspect(d, verifiedItem, ws).records[0];
  const beforeReport = verifiedItem.reports[0];
  assert.ok(beforeRec.publishedAt);
  assert.equal(beforeRec.verificationState, 'verified');
  assert.throws(() => R.dispatch(d, verifiedItem, ws));
  assert.equal(R.inspect(d, verifiedItem, ws).records[0].publishedAt, beforeRec.publishedAt);
  assert.equal(verifiedItem.reports[0], beforeReport);
});
