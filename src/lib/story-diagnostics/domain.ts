import { previewOrigin } from '../types/production.ts';
import { copy } from '../key-moments/domain.ts';
import { current, freshness, proposalIssues, inspectSnapshot, diagnosticReview } from './rules.ts';
import {
  type Data,
  type Finding,
  type Disposition,
  type Event,
  type Repair,
  type Receipt,
  type Operation,
  type MutableSnapshot,
  type Filters,
  severities,
  strengths,
} from './models.ts';
export { copy, current, freshness, proposalIssues };
export const uid = (d: Data, prefix: string) => prefix + '-' + ++d.serial;
export const stamp = () => new Date().toISOString();
export function finding(d: Data, id: string) {
  const f = d.findings.find((x) => x.id === id);
  if (!f) throw Error('Finding is unavailable.');
  return f;
}
export function repair(d: Data, id: string) {
  const p = d.repairs.find((x) => x.id === id);
  if (!p) throw Error('Repair is unavailable.');
  return p;
}
export function requireText(s: string, label = 'Review rationale') {
  if (!s.trim()) throw Error(label + ' is required.');
  if (s.length > 12000) throw Error(label + ' is too long.');
}
export function event(
  d: Data,
  f: Finding,
  kind: Event['kind'],
  targetId: string,
  previousStatus: string,
  nextStatus: string,
  rationale: string,
  version = f.reviewRevision,
) {
  requireText(rationale);
  const e: Event = {
    id: uid(d, 'EV'),
    findingId: f.id,
    targetId,
    kind,
    reviewerId: f.ownerModule,
    previousStatus,
    nextStatus,
    rationale: rationale.trim(),
    targetRevisionId: d.currentRevisionId,
    entityVersion: version,
    recordedAt: stamp(),
  };
  d.events.push(e);
  f.lastReview = e.recordedAt;
  return e;
}
const transitions: Record<Disposition, Disposition[]> = {
  suspected: ['confirmed', 'dismissed', 'intentional-exception'],
  confirmed: ['dismissed', 'intentional-exception', 'repair-proposed', 'reopened'],
  dismissed: ['reopened'],
  'intentional-exception': ['reopened'],
  'repair-proposed': [
    'confirmed',
    'dismissed',
    'intentional-exception',
    'pending-verification',
    'reopened',
  ],
  'pending-verification': ['reopened', 'confirmed'],
  resolved: ['reopened'],
  reopened: ['confirmed', 'dismissed', 'intentional-exception', 'repair-proposed'],
};
export function review(d: Data, id: string, to: Disposition, rationale: string) {
  const f = finding(d, id);
  requireText(rationale);
  if (!transitions[f.status].includes(to))
    throw Error(
      'QA11: ' +
        f.status +
        ' → ' +
        to +
        ' is not a supported transition. Production resolution requires external verification.',
    );
  if (
    ['confirmed', 'repair-proposed', 'pending-verification'].includes(to) &&
    freshness(d, f) !== 'current'
  )
    throw Error('Reassess current source references before this decision.');
  const from = f.status;
  f.status = to;
  f.reviewRevision++;
  event(d, f, 'finding', id, from, to, rationale);
}
export function reassess(d: Data, id: string, rationale: string) {
  const f = finding(d, id);
  requireText(rationale);
  const r = current(d);
  if (!f.sourceAnchorIds.length || f.sourceAnchorIds.some((id) => !r.catalog[id]?.available))
    throw Error('Required source anchors are unavailable; restore them before reassessment.');
  const before = f.targetRevisionId;
  f.targetRevisionId = r.id;
  f.sourceVersions = Object.fromEntries(
    f.sourceAnchorIds.map((id) => [id, r.catalog[id].revision]),
  );
  f.reviewRevision++;
  f.status = 'reopened';
  event(d, f, 'revalidation', id, before, r.id, rationale);
}
export function changeRevision(d: Data, id: string) {
  const r = d.revisions[id];
  if (!r || r.sandbox) throw Error('Select a source revision, not a sandbox draft.');
  d.currentRevisionId = id;
  for (const debt of d.debt)
    if (debt.targetRevisionId !== id && debt.status !== 'closed') debt.status = 'triggered';
}
export function recordIntent(
  d: Data,
  id: string,
  intention: string,
  rationale: string,
  reconsider: string,
) {
  [intention, rationale, reconsider].forEach((s) => requireText(s));
  const f = finding(d, id);
  review(d, id, 'intentional-exception', rationale);
  d.intents.push({
    id: uid(d, 'INT'),
    findingId: id,
    intention,
    rationale,
    scope: f.targetEntityId,
    owner: f.ownerModule,
    revisionId: d.currentRevisionId,
    reconsider,
  });
  defer(d, id, 'intentional', rationale, reconsider);
}
export function defer(
  d: Data,
  id: string,
  status: Data['debt'][number]['status'],
  rationale: string,
  revisitCondition: string,
) {
  requireText(rationale);
  requireText(revisitCondition, 'Revisit condition');
  const f = finding(d, id);
  const existing = d.debt.find((x) => x.findingId === id && x.status !== 'closed'),
    before = existing?.status ?? 'none';
  const fields = {
    findingId: id,
    ownerId: f.ownerModule,
    priority: f.severity,
    rationale,
    revisitCondition,
    targetRevisionId: d.currentRevisionId,
    status,
  };
  if (existing) Object.assign(existing, fields);
  else d.debt.push({ id: uid(d, 'DEBT'), ...fields });
  f.reviewRevision++;
  event(d, f, 'debt', existing?.id ?? d.debt.at(-1)!.id, before, status, rationale);
}
export function reviewCause(
  d: Data,
  id: string,
  status: Data['hypotheses'][number]['status'],
  rationale: string,
) {
  requireText(rationale);
  const h = d.hypotheses.find((x) => x.id === id);
  if (!h) throw Error('Hypothesis is unavailable.');
  const f = finding(d, h.findingId);
  if (['supported', 'accepted-for-planning'].includes(status) && freshness(d, f) !== 'current')
    throw Error('Reassess current sources before supporting this hypothesis.');
  const before = h.status;
  h.status = status;
  h.reviewNote = rationale;
  f.reviewRevision++;
  event(d, f, 'hypothesis', h.id, before, status, rationale);
}
export function editRepair(
  d: Data,
  id: string,
  changes: Partial<
    Pick<Repair, 'title' | 'summary' | 'rationale' | 'operation' | 'targetModule' | 'causeId'>
  >,
) {
  const p = repair(d, id),
    f = finding(d, p.findingId);
  const before = p.status;
  Object.assign(p, copy(changes));
  p.version++;
  p.status = 'draft';
  p.approvedEventId = null;
  event(
    d,
    f,
    'repair',
    p.id,
    before,
    'draft',
    'Edited proposal; any previous approval is invalidated.',
    p.version,
  );
}
export function refreshRepair(d: Data, id: string, rationale: string) {
  const p = repair(d, id),
    f = finding(d, p.findingId);
  requireText(rationale);
  if (freshness(d, f) !== 'current')
    throw Error('Reassess the finding before refreshing its proposal.');
  p.targetRevisionId = d.currentRevisionId;
  p.sourceVersions = copy(f.sourceVersions);
  p.version++;
  p.status = 'draft';
  p.approvedEventId = null;
  event(d, f, 'repair', id, 'stale', 'draft', rationale, p.version);
}
export function approveRepair(d: Data, id: string, rationale: string) {
  const p = repair(d, id),
    f = finding(d, p.findingId);
  requireText(rationale);
  const issues = proposalIssues(d, p);
  if (issues.length) throw Error(issues.join(' '));
  if (!['confirmed', 'repair-proposed', 'pending-verification'].includes(f.status))
    throw Error('Confirm the canonical finding before approving a repair.');
  if (p.status === 'rejected') throw Error('Edit the rejected proposal before approving it.');
  const before = p.status;
  p.status = 'approved';
  const e = event(d, f, 'repair', id, before, 'approved', rationale, p.version);
  p.approvedEventId = e.id;
  if (f.status === 'confirmed')
    review(d, f.id, 'repair-proposed', 'Human-approved repair draft; source remains unchanged.');
}
export function rejectRepair(d: Data, id: string, rationale: string) {
  const p = repair(d, id),
    f = finding(d, p.findingId);
  requireText(rationale);
  const before = p.status;
  p.status = 'rejected';
  p.approvedEventId = null;
  event(d, f, 'repair', id, before, 'rejected', rationale, p.version);
}
export function applyOperation(r: ReturnType<typeof current>, o: Operation) {
  const u = r.units.find((x) => x.id === o.unitId);
  if (!u) throw Error('Draft target is unavailable.');
  switch (o.kind) {
    case 'append':
      u.text += ' ' + o.text;
      u.bridgePresent = true;
      break;
    case 'replace':
      u.text = o.text;
      u.bridgePresent = true;
      u.certainty = 'qualified';
      break;
    case 'setup':
      r.units[0].text += ' ' + o.text;
      u.bridgePresent = true;
      break;
    case 'payoff':
      u.payoffId = o.referenceId;
      break;
    case 'context':
      u.requiredContextIds = [o.referenceId];
      break;
    case 'attribute':
      if (!u.entity) throw Error('No explicit entity attribute to revise.');
      u.entity.value = o.text;
      break;
    case 'reorder':
      r.units = r.units.filter((x) => x.id !== u.id);
      r.units.splice(o.position, 0, u);
      break;
    case 'evidence':
      u.anchorIds = [...new Set([...u.anchorIds, o.referenceId])];
      break;
    case 'intent':
      break;
  }
}
export function simulate(d: Data, id: string): Receipt {
  const p = repair(d, id),
    f = finding(d, p.findingId),
    issues = proposalIssues(d, p);
  if (issues.length) throw Error(issues.join(' '));
  const baseline = current(d),
    draft = copy(baseline);
  draft.id = uid(d, 'SANDBOX');
  draft.label = 'Hypothetical draft · ' + p.title;
  draft.sandbox = true;
  draft.origin = 'Local proposal simulation; not applied to source';
  applyOperation(draft, p.operation);
  const before = inspectSnapshot(baseline),
    after = inspectSnapshot(draft),
    b = before.find((r) => r.key === f.ruleKey),
    a = after.find((r) => r.key === f.ruleKey);
  const originalResult: Receipt['originalResult'] =
    !b || b.result === 'inconclusive'
      ? 'inconclusive'
      : b.result === 'not-testable'
        ? 'not-testable'
        : b.result === 'triggered' && (!a || a.result === 'clear')
          ? 'no-longer-triggered'
          : a?.result === 'triggered'
            ? 'still-present'
            : 'inconclusive';
  const regressions = after.filter(
    (a) =>
      a.result === 'triggered' && !before.some((b) => b.key === a.key && b.result === 'triggered'),
  );
  const outcome: Receipt['outcome'] =
    originalResult === 'still-present'
      ? 'failed'
      : ['not-testable', 'inconclusive'].includes(originalResult)
        ? 'inconclusive'
        : regressions.length || after.some((a) => a.result === 'not-testable')
          ? 'partial'
          : 'passed-local-checks';
  const receipt: Receipt = {
    id: uid(d, 'CHECK'),
    findingId: f.id,
    repairProposalId: p.id,
    proposalVersion: p.version,
    baselineRevisionId: baseline.id,
    evaluatedRevisionId: draft.id,
    mode: 'sandbox-check',
    outcome,
    originalResult,
    evaluatedRuleIds: [...new Set([...before, ...after].map((r) => r.ruleId))],
    before,
    after,
    unresolvedFindingIds: d.findings
      .filter((x) => x.id !== f.id && !['dismissed', 'intentional-exception'].includes(x.status))
      .map((x) => x.id),
    newRegressionFindingIds: [],
    limitations: [
      'Awaiting actual revision and independent verification.',
      'Rules inspect declared references, attributes and exact sentence matches; they do not judge artistic quality or verify factual truth.',
      'Hypothetical changes never mutate source snapshots or resolve production findings.',
    ],
    reviewerDecision: 'Not reviewed',
    recordedAt: stamp(),
  };
  for (const rule of regressions) {
    const reg = {
      id: uid(d, 'REG'),
      receiptId: receipt.id,
      rule,
      status: 'open' as const,
      rationale: '',
    };
    d.regressions.push(reg);
    receipt.newRegressionFindingIds.push(reg.id);
  }
  d.revisions[draft.id] = draft;
  d.receipts.push(receipt);
  if (p.status === 'draft') p.status = 'simulated';
  event(
    d,
    f,
    'verification',
    receipt.id,
    'not-run',
    outcome,
    'Ran deterministic local checks on an isolated draft.',
    p.version,
  );
  return receipt;
}
export function handoff(d: Data, id: string) {
  const p = repair(d, id),
    f = finding(d, p.findingId),
    issues = proposalIssues(d, p);
  if (issues.length) throw Error(issues.join(' '));
  const approval = d.events.find(
    (e) =>
      e.id === p.approvedEventId &&
      e.targetId === p.id &&
      e.entityVersion === p.version &&
      e.nextStatus === 'approved',
  );
  if (!approval || !['approved', 'previewed'].includes(p.status))
    throw Error('A current human approval is required for handoff preview.');
  if (!['repair-proposed', 'pending-verification'].includes(f.status))
    throw Error('Finding is not awaiting an approved repair.');
  const h = {
    id: uid(d, 'HANDOFF'),
    ...previewOrigin({ workspaceId: d.workspaceId, projectId: d.id }, 'repair', p.id, p.version),
    proposalId: p.id,
    findingId: f.id,
    targetRevisionId: d.currentRevisionId,
    destination: p.targetModule,
    linkedEntityIds: [f.targetEntityId, ...f.sourceAnchorIds],
    sourceVersions: copy(p.sourceVersions),
    requestedChange: p.summary,
    rationale: p.rationale,
    operation: copy(p.operation),
    proposalVersion: p.version,
    approvalEventId: approval.id,
    findingReviewRevision: f.reviewRevision,
    status: 'previewed' as const,
    label: 'Handoff Preview — Not Sent' as const,
    risks: p.risks,
    receiptIds: d.receipts
      .filter((r) => r.repairProposalId === id && r.proposalVersion === p.version)
      .map((r) => r.id),
  };
  d.handoffs.push(h);
  p.status = 'previewed';
  if (f.status === 'repair-proposed')
    review(
      d,
      f.id,
      'pending-verification',
      'Prepared a local handoff preview; awaiting actual production revision.',
    );
  return h;
}
export function runReview(d: Data) {
  const run = {
    id: uid(d, 'RUN'),
    revisionId: d.currentRevisionId,
    results: diagnosticReview(d),
    recordedAt: stamp(),
  };
  d.runs.push(run);
  const r = current(d);
  for (const result of run.results.filter(
    (x) => x.result === 'triggered' && !['QA05', 'QA07', 'QA08'].includes(x.ruleId),
  )) {
    if (d.findings.some((f) => f.ruleKey === result.key)) continue;
    const u = r.units.find((u) => u.id === result.targetId);
    if (!u) continue;
    const refs = [...new Set(result.anchorIds)];
    d.findings.push({
      id: uid(d, 'DI-rule'),
      workspaceId: d.workspaceId,
      projectId: d.id,
      targetRevisionId: r.id,
      category: result.category,
      title: result.ruleId + ' · ' + result.explanation,
      explanation: result.explanation,
      severity: result.severity,
      evidenceStrength: 'moderate',
      status: 'suspected',
      detectionBasis: 'deterministic-rule',
      sourceAnchorIds: refs,
      sourceVersions: Object.fromEntries(refs.map((id) => [id, r.catalog[id]?.revision ?? 0])),
      targetEntityId: u.id,
      ruleKey: result.key,
      issueKey: result.key,
      affectedBeatIds: [u.beatId],
      affectedSceneIds: [u.sceneId],
      affectedScriptSectionIds: [u.id],
      hypothesisIds: [],
      linkedFindingIds: [],
      repairProposalIds: [],
      ownerModule: 'Editorial · Local rule review',
      reviewRevision: 1,
      context: [u.anchorIds[0], u.anchorIds[0], u.anchorIds.at(-1)!],
      uncertainties: result.limitations,
      complexity: 'Unknown',
      classification: 'Observed',
      interpretation: result.explanation,
      remedy: 'Human review required',
      origins: [run.id],
      basisGroup: 'deterministic-snapshot-rules',
      lastReview: run.recordedAt,
      still: -1,
    });
  }
  return run;
}
export function snapshot(d: Data): MutableSnapshot {
  return copy({
    findings: d.findings,
    hypotheses: d.hypotheses,
    repairs: d.repairs,
    intents: d.intents,
    debt: d.debt,
  });
}
export function restore(d: Data, s: MutableSnapshot, kind: 'undo' | 'redo') {
  const prior = new Map(d.findings.map((f) => [f.id, f]));
  const priorRepairs = new Map(d.repairs.map((p) => [p.id, p]));
  Object.assign(d, copy(s));
  for (const debt of d.debt)
    if (debt.targetRevisionId !== d.currentRevisionId && debt.status !== 'closed')
      debt.status = 'triggered';
  for (const f of d.findings) {
    const previous = prior.get(f.id);
    if (
      JSON.stringify(f) === JSON.stringify(previous) &&
      !d.repairs.some(
        (p) => p.findingId === f.id && JSON.stringify(p) !== JSON.stringify(priorRepairs.get(p.id)),
      )
    )
      continue;
    f.reviewRevision = Math.max(f.reviewRevision, previous?.reviewRevision ?? 0) + 1;
    event(
      d,
      f,
      kind,
      f.id,
      'previous local state',
      'restored local state',
      'Compensating ' + kind + '; immutable audit, receipts and handoffs are retained.',
    );
  }
  for (const p of d.repairs) {
    const previous = priorRepairs.get(p.id);
    if (JSON.stringify(p) === JSON.stringify(previous)) continue;
    p.version = Math.max(p.version, previous?.version ?? 0) + 1;
    if (p.approvedEventId) {
      p.status = 'draft';
      p.approvedEventId = null;
    }
  }
}
export function filtered(d: Data, filters: Filters) {
  const deps = (id: string) =>
    d.dependencies.filter((x) => x.findingId === id && x.basis === 'explicit-reference').length;
  return d.findings
    .filter(
      (f) =>
        [
          f.id,
          f.title,
          f.explanation,
          ...f.affectedBeatIds,
          ...f.affectedSceneIds,
          ...f.affectedScriptSectionIds,
        ]
          .join(' ')
          .toLowerCase()
          .includes(filters.query.toLowerCase()) &&
        (filters.category === 'All' || f.category === filters.category) &&
        (filters.severity === 'All' || f.severity === filters.severity) &&
        (filters.status === 'All' || f.status === filters.status) &&
        (filters.basis === 'All' || f.detectionBasis === filters.basis) &&
        (filters.freshness === 'All' || freshness(d, f) === filters.freshness),
    )
    .sort((a, b) =>
      filters.sort === 'Evidence strength'
        ? strengths.indexOf(b.evidenceStrength) - strengths.indexOf(a.evidenceStrength) ||
          a.id.localeCompare(b.id)
        : filters.sort === 'Dependency impact'
          ? deps(b.id) - deps(a.id) || a.id.localeCompare(b.id)
          : filters.sort === 'Last review'
            ? b.lastReview.localeCompare(a.lastReview) || a.id.localeCompare(b.id)
            : severities.indexOf(b.severity) - severities.indexOf(a.severity) ||
              strengths.indexOf(b.evidenceStrength) - strengths.indexOf(a.evidenceStrength) ||
              a.id.localeCompare(b.id),
    );
}
