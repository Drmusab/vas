import { canonical } from '../publishing/contract.ts';
import { evaluateCapabilityHealth, authorizedRelease } from './impact.ts';
import {
  latestAttempt,
  book,
  valid,
  deny,
  yes,
  scope,
  min,
  currentRelease,
  type Ctx,
  type Case,
  type Effect,
  type Outcome,
  type Lookup,
  type Gap,
  type Check,
  type Phase,
} from './domain.ts';
// The desk and incident registry may wrap the same receipt in distinct reactive proxies.
// Compare the complete issued snapshot and its last revision, including revocation.
function issued<T extends { id: string }>(records: T[], entry: T) {
  const current = records.findLast((row) => row.id === entry.id);
  return !!current && canonical(current) === canonical(entry);
}
export const unresolved = (v: Outcome) =>
  [
    'Outcome unknown',
    'Reconciliation required',
    'Partial success',
    'In progress',
    'Acknowledged',
  ].includes(v);
export const lookupScope = (x: Case) => canonical([x.workspaceId, x.id, x.op]);
export function evaluateReconciliationEvidence(q: Ctx, x: Case, priorOnly = false) {
  const op = x.op;
  const local = valid(q, x) && (!op || op.workspaceId === q.s.ws);
  const entries = (local ? x.lookups : []).filter(
    (l) => l.attempt === latestAttempt(x) && l.scope === lookupScope(x) && l.observed <= q.s.now,
  );
  const proof = entries.at(-1);
  function result(outcome: Outcome, reason: string) {
    return { outcome, reason, proof, refs: entries.map((l) => l.id), unknown: unresolved(outcome) };
  }
  if (!local) return result('Outcome unknown', 'Workspace mismatch.');
  if (!op) return result('Not submitted', 'No submitted operation is associated with this signal.');
  if (!priorOnly && x.running === 'retry')
    return result('In progress', 'An isolated attempt is being simulated. Await its receipt.');
  if (!proof) return result('Outcome unknown', 'A missing response leaves the effect unresolved.');
  if (
    entries.some((l) => l.kind === 'conflict') ||
    (entries.some((l) => l.kind === 'matched') && entries.some((l) => l.kind === 'absent'))
  )
    return result('Reconciliation required', 'Conflicting observations need owner review.');
  if (proof.kind === 'matched' && proof.receipt && proof.object)
    return result('Verified success', 'Matched object and receipt. Do not resubmit.');
  if (proof.kind === 'partial')
    return result('Partial success', 'Reconcile outstanding components with Publishing.');
  if (proof.kind === 'absent' && proof.receipt && !proof.object && proof.observed >= op.submitted)
    return result('Confirmed failure', 'Fixture lookup confirms no side effect for this attempt.');
  return result('Reconciliation required', 'No authoritative receipt. Request manual review.');
}
export function fixtureLookup(q: Ctx, x: Case, kind: Lookup['kind']): Lookup {
  const id = 'LOOK-' + x.id + '-' + (x.lookups.length + 1);
  return {
    id,
    scope: lookupScope(x),
    attempt: latestAttempt(x),
    observed: q.s.now,
    kind,
    object: kind === 'matched' ? 'SIM-OBJECT-' + x.id : null,
    receipt: kind === 'matched' || kind === 'absent' ? 'SIM-RECEIPT-' + id : null,
  };
}
export function evaluateRecoveryAuthorization(q: Ctx, x: Case, effect: Effect) {
  const g = x.grant;
  if (!valid(q, x) || x.mergedInto || x.phase === 'Closed')
    return deny('CONTEXT', 'Select an active canonical case.');
  if (x.hardStop)
    return deny(
      'DENIED',
      'Owner policy requires external resolution. Local approval cannot override it.',
    );
  if (!g || !issued(q.s.grants, g) || !g.effects.includes(effect) || g.scope !== scope(x))
    return deny('AUTHORIZATION', 'Approve this proposal revision, target and side effect.');
  if (!(g.issued <= q.s.now && q.s.now < g.expires))
    return deny('EXPIRED', 'Approval expired. Obtain renewed review.', [g.id]);
  return yes('Authorized for ' + effect, [g.id]);
}
function previewScopeCurrent(q: Ctx, x: Case) {
  const o = x.op;
  if (!o || !o.contract) return false;
  const release = currentRelease(q, o.releasePackageRevisionRef);
  return (
    !!release &&
    release.targetChannelRef === x.channel &&
    release.releaseFingerprint === o.fingerprint &&
    authorizedRelease(q, release.revisionId) &&
    !q.d.publicationRecords.some(
      (p) =>
        p.workspaceId === q.s.ws &&
        (p.publicationIntentRef === o.publicationIntentRef ||
          p.releasePackageRevisionRef === o.releasePackageRevisionRef),
    )
  );
}
export function evaluateRetrySafety(q: Ctx, x: Case) {
  const o = x.op,
    r = evaluateReconciliationEvidence(q, x, true);
  if (!o) return deny('BLOCKED', 'No original delivery attempt.');
  if (r.unknown)
    return deny(
      'RECONCILE',
      'Reconciliation required. A lost response cannot establish failure.',
      r.refs,
    );
  if (r.outcome !== 'Confirmed failure' || x.completed)
    return deny('BLOCKED', 'An existing effect or completed action prevents resubmission.', r.refs);
  if (!r.proof || q.s.now - r.proof.observed >= 60 * min)
    return deny('RECONCILE', 'Refresh the no-effect receipt before a retry.');
  const release = currentRelease(q, o.releasePackageRevisionRef);
  if (
    !release ||
    release.targetChannelRef !== x.channel ||
    release.releaseFingerprint !== o.fingerprint ||
    o.destinationChannelRef !== x.channel ||
    !x.affectedReleaseRefs.includes(release.revisionId) ||
    !o.operationRef ||
    !x.operationRefs.includes(o.operationRef) ||
    !o.publicationIntentRef ||
    !o.attempt
  )
    return deny('REVISION', 'Operation scope or release revision changed.');
  if (!o.contract || o.fixture !== 'absent' || x.hardStop)
    return deny(
      'BLOCKED',
      'No compatible provider deduplication contract or policy forbids this action.',
    );
  if (x.attempts.length >= o.budget)
    return deny('EXHAUSTED', 'Retry budget exhausted. Escalate to Publishing.');
  if (x.cooldown > q.s.now) return deny('COOLDOWN', 'Wait for the five-minute backoff interval.');
  const auth = evaluateRecoveryAuthorization(q, x, 'retry');
  if (!auth.ok) return auth;
  const health = evaluateCapabilityHealth(q, x.channel, 'publish');
  const short = q.d.assets.find(
    (a) =>
      a.workspaceId === q.s.ws &&
      release.assetRevisionRefs.includes(a.id + '@' + a.revisionId) &&
      a.aspectRatio === '9:16' &&
      a.durationSec !== null &&
      a.durationSec <= 60 &&
      !a.withdrawn &&
      a.localAssetAvailable,
  );
  if (
    !short ||
    !previewScopeCurrent(q, x) ||
    !health.allowed ||
    health.affected.some((z) => z.id !== x.id) ||
    x.fault === 'Unavailable' ||
    !x.probe ||
    x.phase !== 'Remediating' ||
    book(q, x)?.kind !== 'Delivery'
  )
    return deny(
      'BLOCKED',
      'Check current grant, vertical asset, route probe, runbook and competing incidents.',
    );
  return {
    ok: true,
    code: 'LIMITED',
    reason: 'One isolated Shorts preview only. No public dispatch or expansion.',
    refs: [short.id, ...auth.refs, ...r.refs],
  };
}
export function validateRecoveryPrerequisites(q: Ctx, x: Case, effect: Effect) {
  const b = book(q, x);
  if (
    !b ||
    !b.steps.some((step) => step.effect === effect) ||
    !b.categories.includes(x.category) ||
    b.kind !== (x.op ? 'Delivery' : x.gaps.length ? 'Coverage' : 'Service') ||
    !x.draft.plan.trim()
  )
    return deny('BOOK', 'Missing plan or incompatible pinned runbook.');
  const auth = evaluateRecoveryAuthorization(q, x, effect);
  if (!auth.ok) return auth;
  if (effect === 'verify')
    return x.phase === 'Verifying' && x.completed
      ? auth
      : deny('STAGE', 'Collect restoration evidence first.');
  if (x.phase !== 'Remediating') return deny('STAGE', 'Contain and begin recovery first.');
  if (x.running && x.running !== effect) return deny('BUSY', 'Finish the active step first.');
  if (effect === 'probe' || effect === 'restore access')
    return x.probe ? deny('DONE', 'Route probe already recorded.') : auth;
  if (!x.probe) return deny('PROBE', 'Collect the targeted route evidence first.');
  if (effect === 'limited read')
    return evaluateCapabilityHealth(q, x.channel, 'read-analytics').state === 'Operational'
      ? auth
      : deny('READ', 'No independently healthy read path.');
  if (effect === 'retry') return evaluateRetrySafety(q, x);
  if (x.unknownDependency)
    return deny('DEPENDENCY', 'Resolve the unknown dependency with Distribution.');
  if (x.op && evaluateReconciliationEvidence(q, x).outcome !== 'Verified success')
    return deny('RECONCILE', 'Existing success must be proven or a scoped retry required.');
  const h = evaluateCapabilityHealth(q, x.channel, x.op ? 'read-publication-status' : x.cap);
  if (!h.allowed)
    return deny('ROUTE', 'Connected Channels must supply a usable route before restoration.');
  return auth;
}
export function validatePartialRecoveryPassport(q: Ctx, x: Case) {
  const p = x.passport;
  if (!p) return deny('NONE', 'No limited access issued.');
  if (p.revoked) return deny('REVOKED', 'Revoked by reviewer.');
  if (q.s.now >= p.expires) return deny('EXPIRED', 'Limited scope expired. Reassess before use.');
  const h = evaluateCapabilityHealth(q, x.channel, 'read-analytics');
  if (
    !issued(q.s.passes, p) ||
    p.scope !== scope(x) ||
    p.grant !== x.grant?.id ||
    !evaluateRecoveryAuthorization(q, x, 'limited read').ok ||
    p.proof !== x.probe ||
    p.cap !== 'read-analytics' ||
    p.channel !== x.channel ||
    p.release !== null ||
    !h.allowed ||
    h.state !== 'Operational' ||
    x.failure
  )
    return deny('SUPERSEDED', 'Reassess scope, authorization and read evidence.');
  return yes('Read audience metrics only. No release, retry or scheduling authority.', [
    p.proof,
    p.grant,
  ]);
}
export function calculateDataRecoveryCoverage(gaps: Gap[]) {
  const missing = gaps.filter(
    (g) => g.state !== 'Complete' || g.slots === null || g.slots !== g.covered,
  );
  const known = gaps.filter((g) => g.slots !== null && g.covered !== null);
  return {
    missing,
    known: known.length,
    expected: known.reduce((a, g) => a + (g.slots ?? 0), 0),
    covered: known.reduce((a, g) => a + (g.covered ?? 0), 0),
    minutes: missing.reduce((a, g) => a + (g.end - g.start) / min, 0),
    blocked: missing.filter((g) => g.mandatory || !g.followUp.trim()),
  };
}
export function evaluateRecoveryVerification(q: Ctx, x: Case) {
  const checks: Check[] = [],
    r = evaluateReconciliationEvidence(q, x),
    b = book(q, x),
    gap = calculateDataRecoveryCoverage(x.gaps);
  const add = (
    code: string,
    name: string,
    method: string,
    result: Check['result'],
    reason: string,
    proof: string[] = [],
    time: number | null = x.restored,
  ) =>
    checks.push({ code, name, method, result, reason, proof, time, mandatory: result !== 'N/A' });
  const auth = evaluateRecoveryAuthorization(q, x, 'verify');
  const h = evaluateCapabilityHealth(q, x.channel, x.op ? 'read-publication-status' : x.cap);
  const current = x.restored !== null && q.s.now >= x.restored && q.s.now - x.restored < 60 * min;
  const primary = x.op?.contract ? evaluateCapabilityHealth(q, x.channel, x.cap) : h;
  const good = !!x.completed && !!x.probe && current;
  const targetOk = !x.op?.contract || previewScopeCurrent(q, x);
  const refs = x.completed
    ? [x.completed, ...(x.probe ? [x.probe] : []), ...new Set([...primary.refs, ...h.refs])]
    : [];
  add(
    'ROUTE',
    'Primary capability',
    'Scoped route probe and restore receipt',
    !x.completed
      ? 'Pending'
      : good && h.allowed && primary.allowed && targetOk && !x.failure
        ? 'Pass'
        : 'Fail',
    !targetOk
      ? 'Pinned release, permission or duplicate check changed.'
      : current
        ? 'Owner route must support the check.'
        : 'Collect fresh restoration evidence.',
    refs,
  );
  add(
    'AUTH',
    'Effective permission',
    'Recheck pinned grant and validity',
    auth.ok ? 'Pass' : x.grant ? 'Fail' : 'Pending',
    auth.reason,
    auth.refs,
    x.grant?.issued ?? null,
  );
  add(
    'OUTCOME',
    'Receipt and duplicate check',
    'Match attempt, external object and unique receipt',
    !x.op
      ? 'N/A'
      : r.unknown
        ? 'Unknown'
        : r.outcome === 'Verified success' && r.proof && q.s.now - r.proof.observed < 60 * min
          ? 'Pass'
          : 'Fail',
    r.reason,
    r.refs,
    r.proof?.observed ?? null,
  );
  add(
    'SYNC',
    'Synchronization and backfill',
    'Compare unique source slots and follow-up owners',
    !x.gaps.length ? 'N/A' : gap.blocked.length ? 'Fail' : 'Pass',
    x.gaps.length
      ? 'Required gaps must be complete. Record an owner for every permitted residual.'
      : 'No historical intervals in this case.',
    x.gaps.map((g) => g.id),
  );
  const other = [
    ...new Set([
      ...h.affected,
      ...primary.affected,
      ...(x.op ? evaluateCapabilityHealth(q, x.channel, x.cap).affected : []),
    ]),
  ].filter((z) => z.id !== x.id && z.phase !== 'Closed');
  add(
    'DEPENDENCY',
    'Downstream consumer',
    'Check dependent route and acknowledgment',
    x.unknownDependency
      ? 'Unknown'
      : !good
        ? 'Pending'
        : x.failDownstream || other.length
          ? 'Fail'
          : 'Pass',
    x.unknownDependency
      ? 'Unresolved edge'
      : other.length
        ? 'Review overlapping incidents.'
        : x.failDownstream
          ? 'Consumer rejected the checkpoint.'
          : 'Inspect downstream response.',
    [...refs, ...other.map((z) => z.id)],
  );
  add(
    'STABILITY',
    'Stable responses',
    'Observe for ' + (b?.window ?? '?') + ' simulated minutes',
    !b || !good || x.restored === null || q.s.now - x.restored < b.window * min
      ? 'Pending'
      : 'Pass',
    'New contradictory evidence invalidates the interval.',
    refs,
    q.s.now,
  );
  return checks;
}
export function evaluateClosureEligibility(q: Ctx, x: Case) {
  const checks = evaluateRecoveryVerification(q, x),
    failed = checks.filter((c) => c.mandatory && c.result !== 'Pass');
  if (x.phase !== 'Verifying' || failed.length || !validateRecoveryPrerequisites(q, x, 'verify').ok)
    return deny(
      'BLOCKED',
      'Mandatory checks outstanding · ' +
        (failed.map((z) => z.name).join(', ') || 'verification stage'),
      failed.flatMap((z) => z.proof),
    );
  const v = x.review;
  if (
    !v ||
    !issued(q.s.reviews, v) ||
    v.scope !== scope(x) ||
    v.grant !== x.grant?.id ||
    q.s.now - v.at >= 30 * min ||
    canonical(v.checks.map((c) => c.proof)) !== canonical(checks.map((c) => c.proof))
  )
    return deny('REVIEW', 'Record a current verification review.');
  return yes('All mandatory checks passed. Owner decisions stay separate.', [v.id]);
}
export const nextPhase: Partial<Record<Phase, Phase>> = {
  Detected: 'Triaged',
  Triaged: 'Investigating',
  Reopened: 'Investigating',
  Investigating: 'Contained',
  Contained: 'Remediating',
  Remediating: 'Restored',
  Restored: 'Verifying',
  Verifying: 'Closed',
};
export function validateIncidentTransition(q: Ctx, x: Case, target: Phase) {
  if (!valid(q, x) || x.mergedInto)
    return deny('CONTEXT', 'Choose the canonical incident in this workspace.');
  if (target === 'Investigating' && ['Verifying', 'Remediating', 'Restored'].includes(x.phase))
    return yes('Reassess the existing evidence.');
  if (target !== nextPhase[x.phase])
    return deny('ORDER', 'Follow the incident lifecycle. Reopening requires a new signal.');
  if (target === 'Contained' && !x.draft.plan.trim())
    return deny('PLAN', 'Enter a containment plan.');
  if (target === 'Remediating') return evaluateRecoveryAuthorization(q, x, 'probe');
  if (
    target === 'Restored' &&
    (!x.completed ||
      x.failure ||
      x.running ||
      x.restored === null ||
      !evaluateRecoveryAuthorization(q, x, 'repair').ok)
  )
    return deny('ACTION', 'Complete the applicable recovery step.');
  if (target === 'Verifying' && !evaluateRecoveryAuthorization(q, x, 'verify').ok)
    return deny('AUTHORIZATION', 'Renew scope before checking recovery.');
  if (target === 'Closed') return evaluateClosureEligibility(q, x);
  return yes('Ready for ' + target);
}
