import { canonical } from '../publishing/contract.ts';
import {
  book,
  bookRef,
  deny,
  yes,
  scope,
  events,
  lock,
  log,
  min,
  invalidate,
  valid,
  message,
  latestAttempt,
  type Effect,
  type Case,
  type Ctx,
  type Draft,
  type Phase,
  type Severity,
  type Cause,
} from './domain.ts';
import { evaluateCapabilityHealth } from './impact.ts';
import {
  evaluateRecoveryVerification,
  evaluateRecoveryAuthorization,
  evaluateReconciliationEvidence,
  fixtureLookup,
  validateRecoveryPrerequisites,
  validateIncidentTransition,
  validatePartialRecoveryPassport,
} from './safety.ts';
export function changePhase(q: Ctx, x: Case, target: Phase) {
  const result = validateIncidentTransition(q, x, target);
  if (!result.ok) return result;
  const t = q.s.now;
  if (target === 'Triaged') x.ack = t;
  if (target === 'Investigating' && ['Verifying', 'Remediating', 'Restored'].includes(x.phase)) {
    invalidate(x);
    x.completed = null;
  }
  if (target === 'Closed') {
    x.closed = t;
    x.verified = x.review!.at;
  }
  if (q.s.filters.phase === x.phase) q.s.filters.phase = '';
  if (target === 'Closed') q.s.filters.metric = '';
  q.s.selected = x.id;
  x.phase = target;
  x.status =
    target === 'Closed' ? 'closed' : target === 'Contained' ? 'recovery-proposed' : 'under-review';
  log(
    q,
    x,
    target === 'Closed' ? 'Closure' : target === 'Contained' ? 'Containment proposal' : target,
    target === 'Contained' ? x.draft.plan : 'Entered ' + target,
    result.refs,
  );
  return yes(x.id + ' · ' + target);
}
export function approve(q: Ctx, x: Case) {
  if (
    !valid(q, x) ||
    x.mergedInto ||
    !['Contained', 'Remediating', 'Restored', 'Verifying'].includes(x.phase) ||
    !book(q, x) ||
    !x.draft.plan.trim() ||
    x.running
  )
    return deny('CONTEXT', 'Contain this incident and review the active plan first.');
  if (x.hardStop) return deny('DENIED', 'An explicit owner restriction blocks approval.');
  const effects: Effect[] = ['probe', 'restore access', 'limited read', 'repair', 'verify'];
  if (x.op?.contract) effects.push('retry');
  const g = lock({
    id: 'AUTH-' + x.id + '-' + (q.s.grants.length + 1),
    scope: scope(x),
    issued: q.s.now,
    expires: q.s.now + 90 * min,
    effects,
    reviewer: 'Simulation reviewer',
  });
  x.grant = g;
  q.s.grants.push(g);
  x.review = null;
  log(
    q,
    x,
    'Authorization',
    x.book + ' · ' + effects.join(', ') + ' · ' + x.draft.plan,
    [g.id],
    g.reviewer,
  );
  return yes('Grant pinned for 90 simulated minutes.');
}
export function nextEffect(q: Ctx, x: Case): Effect {
  return (
    x.running ??
    (!x.probe
      ? x.fault === 'Restricted'
        ? 'restore access'
        : 'probe'
      : x.op && evaluateReconciliationEvidence(q, x).outcome !== 'Verified success'
        ? 'retry'
        : 'repair')
  );
}
export function startStep(q: Ctx, x: Case, effect: Effect) {
  if (x.running || effect !== nextEffect(q, x))
    return deny('ORDER', 'Select the next pending step.');
  const check = validateRecoveryPrerequisites(q, x, effect);
  if (!check.ok) return check;
  x.running = effect;
  log(q, x, 'Recovery action', 'Started simulated ' + effect, check.refs);
  return yes('In progress · ' + effect);
}
export function finishStep(q: Ctx, x: Case, fail: boolean | 'timeout' = false) {
  const effect = x.running;
  if (!effect || !valid(q, x) || (fail === 'timeout' && effect !== 'retry'))
    return deny('STEP', 'No active step.');
  const check = validateRecoveryPrerequisites(q, x, effect);
  if (!check.ok) return check;
  x.running = null;
  if (effect === 'retry') {
    const id = 'SIM-RETRY-' + x.id + '-' + (x.attempts.length + 1);
    x.attempts.push(id);
    x.cooldown = q.s.now + 5 * min;
    const lookup = lock(
      fixtureLookup(q, x, fail === 'timeout' ? 'missing' : fail ? 'absent' : 'matched'),
    );
    x.lookups.push(lookup);
    log(
      q,
      x,
      'Reconciliation',
      fail === 'timeout'
        ? 'No acknowledgment for the new attempt. Reconcile before any further action.'
        : fail
          ? 'Canary failed without effect. Cooldown required.'
          : 'Isolated canary receipt matched.',
      [id, lookup.id],
    );
  }
  if (fail) {
    x.failure = fail === 'timeout' ? 'Outcome unknown' : 'Simulated step failure';
    x.review = null;
    log(q, x, 'Recovery action', 'Step failed · retain containment', [...check.refs]);
    return fail === 'timeout'
      ? deny('RECONCILE', 'Outcome unknown. Reconcile this attempt.')
      : deny('FAILED', 'Step failed. Review evidence before another action.');
  }
  x.failure = '';
  const ref = log(
    q,
    x,
    'Recovery action',
    'Completed ' + effect + ' · verification still required.',
    check.refs,
  );
  if (effect === 'probe' || effect === 'restore access') {
    x.probe = ref;
    return yes('Route evidence recorded. Publishing remains held.');
  }
  x.completed = ref;
  x.restored = q.s.now;
  return changePhase(q, x, 'Restored');
}
export function reconcile(q: Ctx, x: Case, conflict = false) {
  if (!valid(q, x) || !x.op || x.mergedInto || x.phase === 'Closed' || x.running)
    return deny('CONTEXT', 'Select an active delivery incident.');
  const o = x.op;
  if (
    o.workspaceId !== q.s.ws ||
    o.destinationChannelRef !== x.channel ||
    !evaluateCapabilityHealth(q, x.channel, 'read-publication-status').allowed
  )
    return deny('ROUTE', 'No eligible status lookup. Request manual review.');
  const kind = conflict
    ? 'conflict'
    : x.lookups.findLast((l) => l.attempt === latestAttempt(x) && l.kind === 'matched')
      ? 'matched'
      : o.fixture === 'existing'
        ? 'matched'
        : o.fixture === 'absent'
          ? 'absent'
          : o.fixture === 'partial'
            ? 'partial'
            : 'missing';
  const lookup = lock(fixtureLookup(q, x, kind));
  x.lookups.push(lookup);
  if (q.s.filters.metric === 'Unknown outcomes') {
    q.s.selected = x.id;
    q.s.filters.metric = '';
  }
  x.review = null;
  const r = evaluateReconciliationEvidence(q, x);
  log(
    q,
    x,
    'Reconciliation',
    r.reason,
    [lookup.id, lookup.attempt, ...(lookup.receipt ? [lookup.receipt] : [])],
    'Publishing fixture',
  );
  if (conflict) {
    x.passport = null;
    x.failure = 'Conflict';
  }
  return yes(r.reason);
}
export function requestReview(q: Ctx, x: Case) {
  if (!valid(q, x) || !x.op || x.mergedInto || x.phase === 'Closed')
    return deny('CONTEXT', 'Choose an active delivery incident.');
  const outcome = evaluateReconciliationEvidence(q, x);
  const id = log(
    q,
    x,
    'Reconciliation',
    'Manual evidence requested from Publishing. No outcome assumed.',
    [latestAttempt(x), ...outcome.refs],
  );
  return yes('Request staged in the local timeline. No request sent.', [id]);
}
export function issuePassport(q: Ctx, x: Case) {
  const check = validateRecoveryPrerequisites(q, x, 'limited read');
  if (!check.ok) return check;
  if (!x.grant || !x.probe || x.failure || validatePartialRecoveryPassport(q, x).ok)
    return deny('SCOPE', 'Review the existing read scope or failed probe.');
  const p = lock({
    id: 'PART-' + x.id + '-' + (q.s.passes.length + 1),
    incidentRevision: x.revision,
    grant: x.grant.id,
    proof: x.probe,
    scope: scope(x),
    issued: q.s.now,
    expires: Math.min(q.s.now + 30 * min, x.grant.expires),
    channel: x.channel,
    cap: 'read-analytics' as const,
    release: null,
    revoked: false,
  });
  q.s.passes.push(p);
  x.passport = p;
  log(q, x, 'Authorization', 'Limited read-only scope issued.', [p.id, p.grant, p.proof]);
  return yes('Audience reads only. All publication work remains held.');
}
export function revoke(q: Ctx, x: Case) {
  if (!valid(q, x) || x.phase === 'Closed' || !x.passport || x.passport.revoked)
    return deny('SCOPE', 'No current passport.');
  x.passport = lock({ ...x.passport, revoked: true });
  q.s.passes.push(x.passport);
  log(q, x, 'Authorization', 'Limited scope revoked.', [x.passport.id]);
  return yes('Passport revoked.');
}
export function reviewGate(q: Ctx, x: Case) {
  const check = validateRecoveryPrerequisites(q, x, 'verify');
  if (!check.ok) return check;
  const checks = evaluateRecoveryVerification(q, x);
  const v = lock({
    id: 'VERIFY-' + x.id + '-' + (q.s.reviews.length + 1),
    at: q.s.now,
    scope: scope(x),
    grant: x.grant!.id,
    reviewer: 'Simulation reviewer',
    checks,
  });
  q.s.reviews.push(v);
  const failed = checks.filter((c) => c.mandatory && c.result !== 'Pass');
  x.review = failed.length ? null : v;
  log(
    q,
    x,
    'Verification',
    failed.length
      ? 'Blocked · ' + failed.map((c) => c.code).join(', ')
      : 'All applicable checks passed.',
    [v.id, ...checks.flatMap((c) => c.proof)],
    v.reviewer,
  );
  return failed.length
    ? deny('CHECKS', 'Verification recorded. Mandatory checks remain open.')
    : yes('Verified. Review closure separately.');
}
export function recurrence(q: Ctx, x: Case) {
  if (!valid(q, x) || x.phase !== 'Closed' || x.mergedInto)
    return deny('CONTEXT', 'Only closed cases can recur.');
  invalidate(x);
  q.s.filters.phase = '';
  q.s.filters.metric = '';
  q.s.selected = x.id;
  x.phase = 'Reopened';
  x.status = 'reopened';
  x.recurrences++;
  x.closed = null;
  x.verified = null;
  x.completed = null;
  const id = 'RETURN-' + x.id + '-' + x.recurrences;
  x.signals.push({
    id,
    owner: x.id,
    observed: q.s.now,
    description: 'Contradictory route health sample.',
  });
  log(q, x, 'Reopening', 'New degradation invalidates previous verification.', [id]);
  return yes('Incident reopened with prior evidence preserved.');
}
export function advance(q: Ctx, minutes: number) {
  if (!Number.isSafeInteger(minutes) || minutes < 1 || minutes > 1440)
    return deny('TIME', 'Use a positive interval up to one day.');
  q.s.now += minutes * min;
  return yes('Clock advanced ' + minutes + ' minutes. Evidence and permission windows reassessed.');
}
export function reviseBook(q: Ctx, x: Case, adopt = false) {
  const b = book(q, x);
  if (!valid(q, x) || !b || x.phase === 'Closed' || x.mergedInto)
    return deny('CONTEXT', 'Review an active runbook first.');
  const newest = q.s.books.filter((o) => o.kind === b.kind).at(-1)!;
  if (!adopt) {
    const next = lock({
      ...newest,
      revision: newest.revision + 1,
      window: newest.window === 15 ? 25 : 15,
    });
    q.s.books.push(next);
    log(
      q,
      x,
      'Investigation',
      'Published local procedure ' + bookRef(next) + '. Active pin unchanged.',
    );
    return yes('New local revision available. Current proposal remains pinned.');
  }
  if (newest === b || x.running) return deny('REVISION', 'No applicable change.');
  x.book = bookRef(newest);
  invalidate(x);
  x.completed = null;
  if (['Remediating', 'Restored', 'Verifying'].includes(x.phase)) {
    x.phase = 'Contained';
    x.status = 'recovery-proposed';
  }
  log(q, x, 'Containment proposal', 'Adopted ' + x.book + ' · authority reset.');
  return yes('Updated pin. Obtain renewed approval.');
}
export function edit(q: Ctx, x: Case, patch: Partial<Draft> | 'Undo' | 'Redo') {
  if (!valid(q, x) || x.mergedInto) return;
  const prior = lock(x.draft),
    travel = typeof patch === 'string';
  const next = travel ? (patch === 'Undo' ? x.undo : x.redo).at(-1) : { ...x.draft, ...patch };
  if (!next) return;
  if (next.plan !== x.draft.plan) {
    if (x.running || x.phase === 'Closed')
      return message(q.s, deny('LOCK', 'Active or closed procedures are protected.'));
    if (x.grant || x.completed) {
      invalidate(x);
      x.completed = null;
      x.phase = 'Contained';
      x.status = 'recovery-proposed';
      log(q, x, 'Containment proposal', 'Scope changed. Previous approval superseded.');
    }
  }
  if (travel) (patch === 'Undo' ? x.undo : x.redo).pop();
  (patch === 'Undo' ? x.redo : x.undo).push(prior);
  if (!travel) x.redo = [];
  x.draft = { ...next };
  x.reviewedDraft = null;
  q.s.notice = '';
}
export function severityReview(q: Ctx, x: Case, level: Severity, why: string) {
  if (!valid(q, x) || !why.trim() || x.phase === 'Closed' || x.mergedInto)
    return deny('REVIEW', 'Enter a business impact rationale on an active case.');
  log(q, x, 'Severity revision', x.severity + ' → ' + level + ' · ' + why.trim(), [
    ...x.evidenceRefs,
  ]);
  x.severity = level;
  return yes('Severity review recorded.');
}
export function reviewCause(
  q: Ctx,
  x: Case,
  index: number,
  status: Cause['status'],
  evidence: string,
) {
  const h = x.causes[index];
  if (
    !valid(q, x) ||
    !h ||
    x.mergedInto ||
    (!x.signals.some((o) => o.id === evidence) && !events(q, x).some((e) => e.id === evidence))
  )
    return deny('EVIDENCE', 'Select supporting case evidence.');
  const paths: Record<Cause['status'], Cause['status'][]> = {
    Proposed: ['Investigating'],
    Investigating: ['Supported', 'Rejected', 'Unresolved'],
    Supported: ['Confirmed', 'Rejected', 'Unresolved'],
    Confirmed: [],
    Rejected: [],
    Unresolved: ['Investigating'],
  };
  if (!paths[h.status].includes(status))
    return deny('ORDER', 'Review hypothesis stages in sequence.');
  if (
    status === 'Confirmed' &&
    (h.against.length ||
      !events(q, x).some(
        (e) =>
          e.id === evidence &&
          e.kind === 'Reconciliation' &&
          e.refs.some((ref) => x.lookups.some((l) => l.id === ref && l.kind === 'matched')),
      ))
  )
    return deny(
      'PROOF',
      'Confirmation needs a matched owner receipt and no contradicting evidence.',
    );
  if (!h.for.includes(evidence)) h.for.push(evidence);
  h.reviewer = 'Simulation reviewer';
  h.status = status;
  h.at = q.s.now;
  log(q, x, 'Hypothesis review', h.label + ' · ' + status, [evidence]);
  return yes('Interpretation recorded separately from service recovery.');
}
export function correlateOperationalSignals(q: Ctx, x: Case, y: Case) {
  if (x === y || !valid(q, x) || !valid(q, y))
    return deny('SCOPE', 'Select two distinct local incidents.');
  const refs = [x.signals[0].id, y.signals[0].id];
  return x.dependency === y.dependency
    ? yes('Shared ' + x.dependency + ' · timing alone does not confirm a cause.', refs)
    : deny('INDEPENDENT', 'Different dependencies. Link as related only.', refs);
}
export function mergeIncidentCases(q: Ctx, x: Case, y: Case, link = false) {
  const result = correlateOperationalSignals(q, x, y);
  if (
    result.code === 'SCOPE' ||
    x.mergedInto ||
    y.mergedInto ||
    x.phase === 'Closed' ||
    y.phase === 'Closed'
  )
    return deny('SCOPE', 'Use active local cases.');
  if (
    !link &&
    (!result.ok ||
      x.channel !== y.channel ||
      x.cap !== y.cap ||
      x.op ||
      y.op ||
      x.grant ||
      y.grant ||
      y.gaps.length ||
      y.hardStop ||
      !['Detected', 'Triaged', 'Investigating'].includes(y.phase))
  )
    return deny(
      'DUPLICATE',
      'Only same-route duplicate alerts without independent deliveries, gaps or grants may merge.',
    );
  if (!link) y.mergedInto = x.id;
  for (const [item, other] of [
    [x, y],
    [y, x],
  ]) {
    if (!item.related.includes(other.id)) item.related.push(other.id);
    log(
      q,
      item,
      'Correlation',
      (link ? 'Related, independent · ' : 'Reviewed merge · primary ' + x.id + ' · ') + other.id,
      result.refs,
    );
  }
  return yes(
    link
      ? 'Linked without assigning causation.'
      : 'Cases grouped. Original IDs and timelines retained.',
  );
}
export function splitIncidentCase(q: Ctx, x: Case, y: Case) {
  if (!valid(q, x) || !valid(q, y) || y.mergedInto !== x.id)
    return deny('SCOPE', 'No reviewed grouping to split.');
  y.mergedInto = null;
  for (const item of [x, y])
    log(
      q,
      item,
      'Correlation',
      'Split · restored signal ownership to ' + y.id,
      y.signals.map((z) => z.id),
    );
  return yes('Signals restored to their original case.');
}
export function backfill(q: Ctx, x: Case, id: string, assign = false) {
  const gap = x.gaps.find((g) => g.id === id);
  if (!valid(q, x) || !gap || x.phase === 'Closed' || x.mergedInto)
    return deny('GAP', 'No active gap.');
  if (assign) {
    if (gap.mandatory || !x.draft.owner.trim() || gap.state === 'Complete')
      return deny('OWNER', 'A residual needs an owner and a non-mandatory open interval.');
    gap.followUp = x.draft.owner.trim();
  } else {
    const auth = evaluateRecoveryAuthorization(q, x, 'repair');
    if (!auth.ok) return auth;
    if (
      x.running ||
      x.failure ||
      gap.state === 'Complete' ||
      !x.probe ||
      !gap.stableIds ||
      !gap.compatible ||
      !gap.retain ||
      gap.slots === null ||
      !['Remediating', 'Restored', 'Verifying'].includes(x.phase)
    )
      return deny(
        'COMPATIBILITY',
        'Check scoped route, identifiers, schema, retention and coverage.',
      );
    gap.covered = gap.slots;
    gap.state = 'Complete';
    gap.version = 'Window v2';
  }
  x.review = null;
  log(
    q,
    x,
    'Verification',
    assign
      ? 'Residual interval assigned to ' + gap.followUp
      : 'Owner fixture confirms unique coverage. No messages created.',
    [id, gap.version],
  );
  return yes('Coverage record revised.');
}
export const draftKey = (x: Case) => canonical([x.id, x.revision, x.draft]);
