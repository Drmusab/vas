import test from 'node:test';
import assert from 'node:assert/strict';
import { createDiagnostics } from '../src/lib/story-diagnostics/fixtures.ts';
import {
  copy,
  review,
  reassess,
  changeRevision,
  recordIntent,
  defer,
  reviewCause,
  editRepair,
  approveRepair,
  rejectRepair,
  refreshRepair,
  simulate,
  handoff,
  snapshot,
  restore,
  runReview,
  filtered,
} from '../src/lib/story-diagnostics/domain.ts';
import {
  freshness,
  inspectSnapshot,
  diagnosticReview,
  proposalIssues,
  normalizeText,
} from '../src/lib/story-diagnostics/rules.ts';
import {
  adapters,
  parseCandidates,
  mockReport,
  importCandidates,
  exportQA,
} from '../src/lib/story-diagnostics/adapters.ts';
test('council advice is anchored to the selected finding and distinguishes roles', () => {
  const d = createDiagnostics(),
    f = d.findings[2],
    reports = [1, 2, 3, 4].map((role) => JSON.parse(mockReport(d, role, f.id)));
  assert.equal(new Set(reports.map((r) => r.recommendation.recommendation)).size, 4);
  assert.ok(
    reports.every(
      (r) =>
        r.recommendation.findingId === f.id && r.candidates[0].targetEntityId === f.targetEntityId,
    ),
  );
});
test('undo of a separate review preserves an unrelated approved proposal', () => {
  const d = createDiagnostics(),
    p = d.repairs.find((p) => p.status === 'approved')!,
    before = copy(p),
    s = snapshot(d);
  review(d, d.findings[0].id, 'confirmed', 'Checked the source wording.');
  restore(d, s, 'undo');
  assert.deepEqual(
    d.repairs.find((r) => r.id === p.id),
    before,
  );
});
const primary = 'DI-00421',
  pid = 'RP-DI-00421-0';
test('documentary fixture has seven distinct canonical findings and honest source states', () => {
  const d = createDiagnostics();
  assert.equal(d.findings.length, 7);
  assert.equal(d.revisions[d.currentRevisionId].asset.durationMs, 516000);
  assert.equal(freshness(d, d.findings[6]), 'stale');
  assert.equal(freshness(d, d.findings[5]), 'source-unavailable');
  assert.equal(d.repairs.find((p) => p.findingId === 'DI-00423')!.status, 'approved');
  assert.equal(d.receipts[0].outcome, 'inconclusive');
});
test('secondary fixture reuses VSA owner references and supports Arabic source text', () => {
  const d = createDiagnostics('vsa'),
    r = d.revisions[d.currentRevisionId];
  assert.ok(Object.values(r.catalog).some((s) => !s.snapshotOnly));
  assert.match(r.units[0].text, /التفويض/);
  assert.ok(inspectSnapshot(r).every((x) => x.anchorIds.every((id) => !!r.catalog[id])));
});
test('review requires rationale and disallows skipped and production-resolved transitions', () => {
  const d = createDiagnostics();
  assert.throws(() => review(d, primary, 'confirmed', ''));
  assert.throws(() => review(d, primary, 'resolved', 'sandbox passed'), /QA11/);
  assert.throws(() => review(d, primary, 'pending-verification', 'skip'));
  review(d, primary, 'confirmed', 'Reviewed anchored observation.');
  assert.equal(d.findings[0].status, 'confirmed');
  assert.equal(d.events.at(-1)!.previousStatus, 'suspected');
});
test('stale and unavailable are independent from editorial disposition', () => {
  const d = createDiagnostics();
  changeRevision(d, 'valley-r2');
  assert.equal(d.findings[0].status, 'suspected');
  assert.equal(freshness(d, d.findings[0]), 'stale');
  assert.throws(() => review(d, primary, 'confirmed', 'old source'), /Reassess/);
  assert.ok(d.debt.every((x) => x.status === 'triggered'));
  assert.throws(() => reassess(d, 'DI-00426', 'missing context'), /unavailable/);
});
test('source reassessment is explicit and does not refresh proposal approval', () => {
  const d = createDiagnostics();
  changeRevision(d, 'valley-r2');
  reassess(d, primary, 'Reviewed the changed wording.');
  assert.equal(d.findings[0].status, 'reopened');
  assert.equal(freshness(d, d.findings[0]), 'current');
  assert.ok(proposalIssues(d, d.repairs[0]).length);
  refreshRepair(d, pid, 'Reviewed proposal source capture.');
  assert.equal(proposalIssues(d, d.repairs[0]).length, 0);
  assert.equal(d.repairs[0].status, 'draft');
});
test('intent record is scoped and does not suppress source-support issues', () => {
  const d = createDiagnostics();
  recordIntent(
    d,
    primary,
    'Delayed reveal',
    'Keeps a question open.',
    'When the reveal order changes.',
  );
  assert.equal(d.findings[0].status, 'intentional-exception');
  assert.equal(d.findings[4].status, 'suspected');
  assert.equal(d.intents.at(-1)!.scope, d.findings[0].targetEntityId);
  assert.throws(() => recordIntent(d, 'DI-00425', '', 'reason', 'condition'));
});
test('debt has an owner and revisit condition and closing it does not close a finding', () => {
  const d = createDiagnostics();
  assert.throws(() => defer(d, primary, 'deferred', 'reason', ''));
  defer(d, primary, 'awaiting-evidence', 'Need more context.', 'When a cited source is available.');
  const debt = d.debt.at(-1)!;
  assert.equal(debt.ownerId, d.findings[0].ownerModule);
  defer(d, primary, 'closed', 'Editorial reassessment complete.', debt.revisitCondition);
  assert.equal(d.findings[0].status, 'suspected');
});
test('accepted hypothesis remains a planning record and competing causes are preserved', () => {
  const d = createDiagnostics();
  reviewCause(d, d.hypotheses[0].id, 'accepted-for-planning', 'Trace the missing link.');
  assert.equal(d.hypotheses[0].status, 'accepted-for-planning');
  assert.equal(d.findings[0].status, 'suspected');
  assert.equal(d.hypotheses.filter((h) => h.findingId === primary).length, 3);
});
test('sandbox changes a clone and reveals a new repetition regression', () => {
  const d = createDiagnostics(),
    before = JSON.stringify(d.revisions[d.currentRevisionId]);
  const r = simulate(d, pid);
  assert.equal(r.originalResult, 'no-longer-triggered');
  assert.equal(r.outcome, 'partial');
  assert.ok(r.newRegressionFindingIds.length > 0);
  assert.ok(d.regressions.some((r) => r.rule.ruleId === 'QA03'));
  assert.equal(JSON.stringify(d.revisions[d.currentRevisionId]), before);
  assert.equal(d.findings[0].status, 'suspected');
  assert.equal(d.revisions[r.evaluatedRevisionId].sandbox, true);
  assert.throws(() => changeRevision(d, r.evaluatedRevisionId));
});
test('local check outcomes distinguish failed, passed and inconclusive without resolution', () => {
  const d = createDiagnostics();
  const p = d.repairs[0];
  p.operation.kind = 'intent';
  assert.equal(simulate(d, p.id).outcome, 'failed');
  p.operation.kind = 'append';
  p.operation.text = 'A unique bridge is now proposed for review.';
  d.revisions[d.currentRevisionId].units[2].certainty = 'unspecified';
  assert.equal(simulate(d, p.id).outcome, 'passed-local-checks');
  assert.equal(d.findings[0].status, 'suspected');
  const unknown = d.repairs.find((p) => p.findingId === 'DI-00424')!;
  assert.equal(simulate(d, unknown.id).outcome, 'inconclusive');
});
test('approval needs current valid proposal and confirmed finding', () => {
  const d = createDiagnostics();
  assert.throws(() => approveRepair(d, pid, 'ready'), /Confirm/);
  review(d, primary, 'confirmed', 'Source examined.');
  approveRepair(d, pid, 'Accept draft for downstream review.');
  assert.equal(d.repairs[0].status, 'approved');
  assert.equal(d.findings[0].status, 'repair-proposed');
  assert.ok(d.repairs[0].approvedEventId);
});
test('editing an approved repair invalidates approval and blocks handoff', () => {
  const d = createDiagnostics();
  review(d, primary, 'confirmed', 'reason');
  approveRepair(d, pid, 'reason');
  editRepair(d, pid, { summary: 'Changed scope' });
  assert.equal(d.repairs[0].approvedEventId, null);
  assert.equal(d.repairs[0].version, 2);
  assert.throws(() => handoff(d, pid), /approval/);
});
test('rejected drafts require editing before approval', () => {
  const d = createDiagnostics();
  review(d, primary, 'confirmed', 'reason');
  rejectRepair(d, pid, 'Poorly fits the intended meaning.');
  assert.throws(() => approveRepair(d, pid, 'reason'), /Edit/);
  editRepair(d, pid, { summary: 'Revised plan' });
  approveRepair(d, pid, 'reason');
  assert.equal(d.repairs[0].status, 'approved');
});
test('handoff captures approval, source, proposal and receipts but is never sent', () => {
  const d = createDiagnostics();
  review(d, primary, 'confirmed', 'reason');
  approveRepair(d, pid, 'reason');
  simulate(d, pid);
  const before = JSON.stringify(d.revisions[d.currentRevisionId]),
    h = handoff(d, pid);
  assert.equal(h.label, 'Handoff Preview — Not Sent');
  assert.equal(h.status, 'previewed');
  assert.equal(h.destination, 'Script');
  assert.equal(h.receiptIds.length, 1);
  assert.equal(h.proposalVersion, 1);
  assert.equal(d.findings[0].status, 'pending-verification');
  assert.equal(JSON.stringify(d.revisions[d.currentRevisionId]), before);
  changeRevision(d, 'valley-r2');
  assert.throws(() => handoff(d, pid));
});
test('proposal validators reject missing text, references, out-of-bounds order and foreign dependencies', () => {
  const d = createDiagnostics(),
    p = d.repairs[0];
  p.operation.text = '';
  assert.ok(proposalIssues(d, p).length);
  p.operation = {
    kind: 'context',
    unitId: p.operation.unitId,
    text: '',
    referenceId: 'foreign',
    position: 0,
  };
  assert.ok(proposalIssues(d, p).length);
  p.operation.kind = 'reorder';
  p.operation.position = 99;
  assert.ok(proposalIssues(d, p).length);
  p.operation.position = 0;
  p.confirmedDependencies = ['foreign'];
  assert.ok(proposalIssues(d, p).length);
});
test('undo preserves immutable receipts and audit events and invalidates restored approvals', () => {
  const d = createDiagnostics(),
    s = snapshot(d),
    baseline = JSON.stringify(d.revisions[d.currentRevisionId]);
  review(d, primary, 'confirmed', 'reason');
  approveRepair(d, pid, 'reason');
  simulate(d, pid);
  const approved = snapshot(d),
    count = d.events.length,
    receipts = d.receipts.length;
  restore(d, s, 'undo');
  assert.ok(d.events.length > count);
  assert.equal(d.receipts.length, receipts);
  assert.equal(JSON.stringify(d.revisions[d.currentRevisionId]), baseline);
  restore(d, approved, 'redo');
  assert.equal(d.repairs[0].approvedEventId, null);
  assert.throws(() => handoff(d, pid));
});
test('deterministic rules detect exact repetition, missing payoff, context, declared attributes and bridge', () => {
  const d = createDiagnostics(),
    results = inspectSnapshot(d.revisions[d.currentRevisionId]);
  for (const id of ['QA02', 'QA03', 'QA04', 'QA06', 'QA09'])
    assert.ok(results.some((r) => r.ruleId === id && r.result === 'triggered'));
  assert.ok(results.some((r) => r.ruleId === 'QA10' && r.result === 'not-testable'));
  assert.equal(normalizeText('  HELLO,  WORLD! '), 'hello world');
});
test('broken references and untrusted resolved compatibility states surface as local QA issues', () => {
  const d = createDiagnostics();
  d.revisions[d.currentRevisionId].units[0].anchorIds.push('nonexistent');
  d.findings[0].status = 'resolved';
  const r = diagnosticReview(d);
  assert.ok(r.some((x) => x.ruleId === 'QA01' && x.result === 'triggered'));
  assert.ok(r.some((x) => x.ruleId === 'QA08' && x.result === 'triggered'));
});
test('repeated local reviews do not duplicate equivalent canonical diagnostics', () => {
  const d = createDiagnostics();
  runReview(d);
  const count = d.findings.length;
  runReview(d);
  assert.equal(d.findings.length, count);
  assert.equal(d.runs.length, 2);
});
test('candidate report scopes workspace and revision and never accepts media analysis', () => {
  const d = createDiagnostics(),
    raw = JSON.parse(mockReport(d));
  raw.projectId = 'foreign';
  assert.throws(() => parseCandidates(d, JSON.stringify(raw)), /match/);
  raw.projectId = d.id;
  raw.candidates[0].inputType = 'video-analysis';
  assert.equal(parseCandidates(d, JSON.stringify(raw)).rejected.length, 1);
  raw.candidates[0].inputType = 'text';
  raw.candidates[0].sourceAnchorIds = ['foreign'];
  assert.equal(parseCandidates(d, JSON.stringify(raw)).rejected.length, 1);
});
test('equivalent candidates deduplicate without strength inflation; different interpretations are preserved', () => {
  const d = createDiagnostics(),
    strength = d.findings[0].evidenceStrength;
  const duplicate = parseCandidates(d, mockReport(d));
  assert.equal(duplicate.duplicates.length, 1);
  assert.equal(duplicate.candidates.length, 0);
  const conflict = parseCandidates(d, mockReport(d, 1));
  assert.equal(conflict.conflicts.length, 1);
  assert.equal(conflict.candidates.length, 1);
  importCandidates(d, conflict);
  assert.equal(d.findings[0].evidenceStrength, strength);
  assert.equal(d.findings.at(-1)!.status, 'suspected');
  assert.equal(d.findings.at(-1)!.evidenceStrength, 'unknown');
});
test('import rejects malformed descriptors and strips forged approval state', () => {
  const d = createDiagnostics(),
    raw = JSON.parse(mockReport(d, 1));
  raw.candidates[0].status = 'resolved';
  raw.candidates[0].approvedEventId = 'forged';
  let r = parseCandidates(d, JSON.stringify(raw));
  importCandidates(d, r);
  assert.equal(d.findings.at(-1)!.status, 'suspected');
  raw.candidates[0].skillId = 'nonexistent';
  r = parseCandidates(d, JSON.stringify(raw));
  assert.equal(r.rejected.length, 1);
  assert.throws(() => parseCandidates(d, '['));
  assert.throws(() => parseCandidates(d, 'a'.repeat(250001)));
});
test('same title is not sufficient to deduplicate unrelated issues', () => {
  const d = createDiagnostics(),
    raw = JSON.parse(mockReport(d));
  raw.candidates[0].issueKey = 'unrelated';
  const r = parseCandidates(d, JSON.stringify(raw));
  assert.equal(r.candidates.length, 1);
  assert.equal(r.duplicates.length, 0);
});
test('priority keeps critical findings first and filters find canonical scene and status IDs', () => {
  const d = createDiagnostics(),
    filters = {
      query: '',
      category: 'All',
      severity: 'All',
      status: 'All',
      basis: 'All',
      freshness: 'All',
      sort: 'Priority' as const,
    };
  d.findings[6].severity = 'critical';
  assert.equal(filtered(d, filters)[0].id, d.findings[6].id);
  assert.equal(filtered(d, { ...filters, query: 'DI-00421' }).length, 1);
  assert.ok(filtered(d, { ...filters, query: d.findings[0].affectedSceneIds[0] }).length >= 1);
  assert.equal(filtered(d, { ...filters, status: 'dismissed' }).length, 1);
});
test('eleven adapters reuse registry identities and never claim an available runtime', () => {
  assert.equal(adapters.length, 11);
  assert.ok(adapters.every((a) => a.registryStatus !== 'unavailable'));
  assert.ok(adapters.every((a) => a.runtime.includes('Unavailable')));
});
test('export is a complete labeled snapshot without pretending to persist or send', () => {
  const d = createDiagnostics();
  const x = exportQA(d);
  assert.equal(x.mode, 'frontend-only');
  assert.deepEqual(x.findings, d.findings);
  assert.ok(x.limitations.some((x) => x.includes('not production')));
  assert.equal(x.sourceSnapshots[d.currentRevisionId].sandbox, false);
  assert.doesNotThrow(() => JSON.stringify(copy(x)));
});
