import { resolveCanonicalWindowForIntake } from '../../calendar/handoff-gate.ts';
import type { CalendarSchedulingWindow } from '../../calendar/model.ts';
import type { ChannelsFixtureDataset as Dataset, PublicationRecord } from '../domain.ts';
import type { DistributionIntentPayload as Intent } from '../distribution-v29-domain.ts';
import { freeze } from '../../script/models.ts';
import {
  canonical,
  compile,
  revision,
  intentIssue,
  utc,
  approval,
  available,
  type Authorization,
  type Risk,
  type Revision,
  type Payload,
  type WindowSpec,
} from './contract.ts';
import { preflight, type PublishingPreflightOptions } from './checks.ts';
import {
  reduceEvents,
  proof,
  expected,
  operationKey,
  reference,
  incident,
  type Step,
  type Observation,
  type Receipt,
} from './evidence.ts';

export interface Attempt {
  id: string;
  operation: string;
  previous: string | null;
  revision: Revision;
  dispatch: {
    id: string;
    authorization: string;
    clock: string;
    route: Payload['route'];
    owner: WindowSpec['owner'];
    capability: string | null;
    calendar: string | null;
    checks: ReturnType<typeof preflight>['rows'];
    evidence: string[];
    adapter: string | null;
  };
  remote: string | null;
  idempotency: string | null;
  trace: string;
}
export type Proposal = {
  id: string;
  action: Correction;
  preview: ReturnType<typeof correctionPreview>;
  revision: string;
  affected: string[];
  evidence: string[];
  reason: string;
  change: string;
  requiresSeparateAuthorization: true;
  state: 'Draft';
};
export type Release = {
  id: string;
  batch: string;
  label: string;
  simulation: boolean;
  locked: boolean;
  head: Revision;
  history: Revision[];
  undo: Revision[];
  redo: Revision[];
  note: string;
  risk: Risk;
  held: boolean;
  attempts: Attempt[];
  events: Receipt[];
  reports: ReturnType<typeof proof>[];
  reconciliations: {
    attempt: string;
    decision: string;
    candidates: string[];
    reviewer: string;
    evidence: string[];
    when: string;
  }[];
  proposals: Proposal[];
  proposalReviews: { id: string; state: 'Reviewed' | 'Rejected'; at: string; by: string }[];
};
export const stages = [
  'Draft',
  'Preflight',
  'Approval',
  'Ready',
  'Processing',
  'Manual',
  'Verified',
  'Reconcile',
] as const;
export const risks: Risk[] = [
  'Clear',
  'Revoked rights',
  'Source correction',
  'Missing file',
  'Unknown requirement',
  'Stale capability',
  'Pending dependency',
  'Missed deadline',
  'Expired approval',
  'Revoked approval',
  'Changed proof policy',
];
export function createRelease(
  id: string,
  batch: string,
  label: string,
  head: Revision,
  simulation = false,
): Release {
  return {
    id,
    batch,
    label,
    head,
    simulation,
    locked: false,
    history: [],
    undo: [],
    redo: [],
    note: '',
    held: false,
    risk: 'Clear',
    attempts: [],
    events: [],
    reports: [],
    reconciliations: [],
    proposals: [],
    proposalReviews: [],
  };
}
export function localWindow(d: Dataset, mode: Payload['route']): WindowSpec {
  return {
    ref: null,
    open: new Date(utc(d.evaluationClockIso) - 3600000).toISOString(),
    end: new Date(utc(d.evaluationClockIso) + 4 * 3600000).toISOString(),
    owner: mode === 'manual' ? 'manual' : 'local',
    policy: 'strict',
    graceSeconds: 0,
    zone: 'UTC',
  };
}
export async function intake(
  d: Dataset,
  i: Intent,
  workspace: string,
  id: string,
  canonicalWindows?: readonly CalendarSchedulingWindow[],
) {
  const issue = intentIssue(d, i, workspace);
  if (issue) throw Error(issue);
  const binding = d.v29Distribution.bindings.find(
    (x) => x.revisionId === i.destinationBindingRevisionRef,
  )!;
  const meta = d.metadataSnapshots.find(
    (x) => x.id === i.metadataRevisionRef && x.workspaceId === workspace,
  );
  if (!meta) throw Error('Exact metadata revision unavailable. Return to Distribution.');
  const resolvedWindow = resolveCanonicalWindowForIntake({
    workspaceId: workspace,
    calendarRequestRef: i.calendarRequestRef,
    deliveryMode: i.deliveryModePreference,
    canonicalWindows,
    legacyCalendarEvents: d.calendarEvents,
    fallbackWindow: localWindow(d, i.deliveryModePreference),
  });
  const p = compile(d, i, binding.occurrenceRef, meta, resolvedWindow.window);
  return createRelease(
    id,
    'Intake · ' + i.distributionPlanRevisionRef,
    i.platformFormatRef,
    await revision(id, p, null, d.evaluationClockIso),
  );
}
export function insert(items: Release[], item: Release, workspace: string) {
  const p = item.head.payload;
  if (
    p.workspace !== workspace ||
    items.some(
      (x) =>
        x.id === item.id ||
        (x.head.payload.workspace === workspace && x.head.payload.occurrence === p.occurrence),
    )
  )
    throw Error('Occurrence already tracked or workspace changed. Inspect the existing operation.');
  items.push(item);
}
export function saveDraft(item: Release, next: Revision) {
  if (
    item.locked ||
    next.id !== item.head.id ||
    operationKey(next) !== operationKey(item.head) ||
    canonical(next.payload.intent) !== canonical(item.head.payload.intent)
  )
    throw Error('Locked revision or changed destination. Review a new occurrence.');
  item.undo.push(item.head);
  item.head = next;
  item.redo = [];
}
export function restoreLocked(item: Release) {
  const previous = item.history.at(-1);
  if (!previous || item.locked || previous.id !== item.head.previous)
    throw Error('No prior locked revision');
  item.head = previous;
  item.locked = true;
  item.undo = [];
  item.redo = [];
}
export function travel(item: Release, redo = false) {
  if (item.locked) return;
  const value = (redo ? item.redo : item.undo).pop();
  if (value) {
    (redo ? item.undo : item.redo).push(item.head);
    item.head = value;
  }
}
export async function edit(
  item: Release,
  patch: Partial<Pick<Payload, 'visibility' | 'route' | 'window' | 'metadata'>>,
  now: string,
) {
  const p = item.head.payload;
  return revision(item.id, { ...p, ...patch }, item.history.at(-1) ?? null, now);
}
function bindingAuth(d: Dataset, r: Revision, action: Authorization['action']): Authorization {
  const p = r.payload,
    id = 'GOV-SIM-' + r.id + '-' + (d.authorizations.length + 1);
  return freeze({
    id,
    governanceAuthorizationRef: id,
    releaseRevisionRef: r.id,
    releaseFingerprint: r.fingerprint,
    workspace: p.workspace,
    destinationChannelRef: p.intent.destinationChannelRef,
    operation: 'publish',
    action,
    constraint: canonical(p.window),
    deliveryMode: p.route,
    authorizedByRole: 'Simulated release reviewer',
    validFrom: new Date(utc(d.evaluationClockIso) - 3600000).toISOString(),
    expiresAt: new Date(utc(d.evaluationClockIso) + 8 * 3600000).toISOString(),
    revoked: false,
    origin: 'synthetic-fixture',
  });
}
export function inspect(
  d: Dataset,
  item: Release,
  workspace: string,
  options?: PublishingPreflightOptions,
) {
  const r = item.head,
    p = r.payload,
    now = d.evaluationClockIso;
  const attempt = item.attempts.at(-1),
    log = item.events.filter((x) => x.attempt === attempt?.id);
  const flow = reduceEvents(log);
  const format = attempt?.revision.payload.format ?? p.format;
  const units =
    format.kind === 'thread'
      ? format.segments.map((ref, j) => {
          const latest = log.findLast((e) => e.component === j + 1);
          const id = latest?.values.externalId;
          const previous = j === 0 || log.some((e) => e.component === j && e.values.externalId);
          return {
            ref,
            index: j + 1,
            operation: attempt ? attempt.operation + '#' + (j + 1) : null,
            receipt: latest?.id,
            externalId: id,
            status: id
              ? 'Preserve'
              : latest
                ? 'Unknown · reconcile'
                : !previous
                  ? 'Hold for prior post'
                  : 'Review authorization',
          };
        })
      : [];
  const action = flow.retry ? 'retry' : 'publish';
  const auth = d.authorizations.findLast(
    (x) => x.releaseRevisionRef === r.id || item.history.some((h) => h.id === x.releaseRevisionRef),
  ) as Authorization | undefined;
  const authority = approval(auth, r, now, action, item.risk);
  const checks = preflight(
    d,
    r,
    workspace,
    now,
    item.risk,
    authority,
    item.held,
    item.simulation,
    options,
  );
  const records = d.publicationRecords.filter(
    (x) => x.publicationIntentRef === p.occurrence && x.workspaceId === workspace,
  );
  const match = flow.observation;
  const report =
    match && attempt
      ? proof(
          attempt.revision,
          match,
          item.risk === 'Changed proof policy',
          records.find((x) => x.externalPublicationId)?.externalPublicationId ?? undefined,
        )
      : null;
  const verifiedObservation =
    !!report &&
    report.outcome === 'Verified within scope' &&
    !flow.conflict &&
    records.length === 1 &&
    records[0].externalPublicationId === match?.values.externalId;
  // Svelte can expose the same frozen snapshot through two different read proxies.
  const pinned = item.history.at(-1);
  const locked =
    item.locked &&
    !!pinned &&
    Object.isFrozen(r.payload) &&
    pinned.id === r.id &&
    pinned.fingerprint === r.fingerprint &&
    canonical(pinned.payload) === canonical(p);
  const occupied = (!!attempt && !flow.retry) || records.length > 0;
  const eligible = locked && !occupied && !checks.blockers.length;
  const hasProof =
    verifiedObservation && report.revision === r.id && report.fingerprint === r.fingerprint;
  const priorOnly = verifiedObservation && !hasProof;
  function projectStage(): (typeof stages)[number] {
    if (
      flow.conflict ||
      ['unknown', 'partial', 'failed', 'restricted', 'withdrawn', 'attested'].includes(flow.state)
    )
      return 'Reconcile';
    if (priorOnly) return 'Draft';
    if (match) return hasProof ? 'Verified' : 'Reconcile';
    if (occupied)
      return ['manual handoff', 'acknowledged'].includes(flow.state) ? 'Manual' : 'Processing';
    if (!locked) return 'Draft';
    if (!checks.contentReady) return 'Preflight';
    if (authority !== 'Applicable') return 'Approval';
    return eligible ? 'Ready' : 'Preflight';
  }
  const stage = projectStage();
  function nextAction() {
    if (flow.conflict) return 'Escalate conflict';
    if (priorOnly) return 'Review prior publication';
    if (stage === 'Reconcile')
      return report?.outcome === 'Mismatch' ? 'Review correction' : 'Reconcile evidence';
    if (stage === 'Manual') return 'Confirm handoff';
    if (stage === 'Processing') return 'Inspect session';
    if (stage === 'Verified') return 'Review proof';
    if (!checks.contentReady) return 'Resolve ' + checks.blockers[0]?.gate;
    if (!locked) return 'Review & lock';
    if (item.held) return 'Review hold';
    const blocker = checks.blockers.find((c) => c.gate !== 'Authorization');
    if (blocker) return 'Resolve ' + blocker.gate;
    if (authority !== 'Applicable') return 'Review ' + action;
    if (!eligible) return 'Review preflight';
    return p.route === 'manual' ? 'Prepare handoff' : 'Simulate dispatch';
  }
  const next = nextAction();
  const analyze =
    hasProof && attempt && report && records.length === 1
      ? reference(
          d,
          attempt.revision,
          records[0],
          report,
          item.proposals.map((x) => x.id),
        )
      : null;
  return {
    item,
    r,
    p,
    flow,
    attempt,
    log,
    units,
    auth,
    authority,
    checks,
    records,
    report,
    stage,
    eligible,
    occupied,
    action,
    next,
    analyze,
    hasProof,
    verifiedObservation,
    locked,
  };
}
export type Row = ReturnType<typeof inspect>;
export function portfolio(rows: Row[]) {
  const count = (fn: (x: Row) => boolean) => rows.filter(fn).length;
  const verified = count((x) => x.verifiedObservation),
    unknown = count((x) => x.flow.state === 'unknown'),
    partial = count((x) => x.flow.state === 'partial');
  const active = count((x) => ['Processing', 'Manual'].includes(x.stage));
  const blocked = count((x) => x.checks.blockers.some((f) => f.gate !== 'Authorization'));
  return {
    packages: rows.length,
    locked: count((x) => x.locked),
    verified,
    unknown,
    partial,
    blocked,
    held: count((x) => x.item.held),
    active,
    ready: count((x) => x.eligible),
    manual: count((x) => x.stage === 'Manual'),
    pending: count((x) => x.stage === 'Approval'),
    operations: count((x) => !!x.attempt),
    attempts: rows.reduce((n, x) => n + x.item.attempts.length, 0),
    records: rows.reduce((n, x) => n + x.records.length, 0),
    corrections: rows.reduce(
      (n, x) =>
        n +
        x.item.proposals.filter(
          (y) =>
            !x.item.proposalReviews.some(
              (review) => review.id === y.id && review.state === 'Rejected',
            ),
        ).length,
      0,
    ),
    state: !rows.length
      ? 'Empty'
      : verified === rows.length
        ? 'Complete within scope'
        : verified || partial
          ? 'Partially delivered'
          : unknown
            ? 'Requires reconciliation'
            : active
              ? 'In progress'
              : blocked
                ? 'Blocked'
                : 'Not started',
  };
}
export function lock(d: Dataset, item: Release, ws: string, options?: PublishingPreflightOptions) {
  const x = inspect(d, item, ws, options);
  if (item.locked || x.occupied || !x.checks.contentReady)
    throw Error('Lock blocked. Resolve content and prior operations first.');
  item.history.push(item.head);
  item.locked = true;
  item.undo = [];
  item.redo = [];
}
export function authorize(
  d: Dataset,
  item: Release,
  ws: string,
  options?: PublishingPreflightOptions,
) {
  const x = inspect(d, item, ws, options);
  if (
    !x.locked ||
    x.occupied ||
    x.authority === 'Applicable' ||
    x.checks.blockers.some((c) => c.gate !== 'Authorization') ||
    ['Expired approval', 'Revoked approval'].includes(item.risk)
  )
    throw Error('Review mandatory findings and the exact action before authorization.');
  d.authorizations.push(bindingAuth(d, item.head, x.action as Authorization['action']));
}
function start(
  d: Dataset,
  item: Release,
  auth: Authorization,
  checks: ReturnType<typeof preflight>['rows'],
) {
  const revision = item.head,
    p = revision.payload,
    operation = operationKey(revision),
    previous = item.attempts.at(-1);
  const id = 'ATT-' + item.id + '-' + (item.attempts.length + 1);
  const attempt: Attempt = {
    id,
    operation,
    revision,
    previous: previous?.id ?? null,
    remote: p.route === 'manual' ? null : 'MOCK-' + id,
    idempotency: null,
    trace: 'TRACE-' + id,
    dispatch: {
      id: 'DISP-' + id,
      clock: d.evaluationClockIso,
      authorization: auth.id,
      calendar: p.window.ref,
      owner: p.window.owner,
      capability: p.intent.capabilitySnapshotRef,
      checks,
      route: p.route,
      adapter: p.adapter,
      evidence: item.events.map((x) => x.id),
    },
  };
  item.attempts.push(freeze(attempt));
  append(d, item, p.route === 'manual' ? 'manual handoff' : 'dispatching');
}
export function dispatch(
  d: Dataset,
  item: Release,
  ws: string,
  options?: PublishingPreflightOptions,
) {
  // One synchronous claim and append. No yield between validation and reservation.
  const x = inspect(d, item, ws, options);
  if (!x.eligible || !x.auth || !Object.isFrozen(item.head.payload))
    throw Error(
      'Dispatch held · ' +
        (x.occupied
          ? 'existing or unresolved operation'
          : x.checks.blockers.map((x) => x.gate).join(', ') || 'review revision'),
    );
  start(d, item, x.auth, x.checks.rows);
}
export function seedAttempt(d: Dataset, item: Release) {
  if (item.attempts.length || !item.simulation || !item.locked)
    throw Error('Invalid historical seed');
  const auth = bindingAuth(d, item.head, 'publish');
  d.authorizations.push(auth);
  start(d, item, auth, []);
}
type Input = {
  sourceId?: string;
  occurred?: string | null;
  values?: Partial<Observation>;
  support?: string;
  component?: number;
};
function append(d: Dataset, item: Release, kind: Step, input: Input = {}) {
  const a = item.attempts.at(-1)!;
  const r = a.revision,
    p = r.payload,
    idx = item.events.length + 1,
    id = 'EV-' + item.id + '-' + idx;
  const now = new Date(utc(d.evaluationClockIso) + idx * 1000).toISOString();
  const event: Receipt = {
    id,
    sourceId: input.sourceId ?? id,
    occurred: input.occurred === undefined ? now : input.occurred,
    observed: now,
    kind,
    attempt: a.id,
    operation: a.operation,
    destination: p.intent.destinationChannelRef,
    values: input.values ?? {},
    origin:
      kind === 'attested'
        ? 'user'
        : [
              'observed',
              'partial',
              'withdrawn',
              'restricted',
              'absence confirmed',
              'cancelled',
            ].includes(kind)
          ? 'platform'
          : ['manual handoff', 'acknowledged', 'cancel requested'].includes(kind)
            ? 'local'
            : 'adapter',
    support: input.support ?? 'FIXTURE-' + id,
    component: input.component ?? null,
    simulated: true,
    bytes:
      kind === 'uploading'
        ? 54000000
        : ['upload complete', 'processing'].includes(kind)
          ? 75000000
          : null,
    total: ['uploading', 'upload complete', 'processing'].includes(kind) ? 75000000 : null,
  };
  const same = item.events.find((e) => e.sourceId === event.sourceId);
  if (
    same &&
    same.kind === kind &&
    canonical(same.values) === canonical(event.values) &&
    same.occurred === event.occurred
  )
    return;
  item.events.push(freeze(event));
  const flow = reduceEvents(item.events.filter((e) => e.attempt === a.id));
  const pub = flow.observation;
  const component = event.component;
  const existing = d.publicationRecords.filter(
    (x) => x.publicationIntentRef === p.occurrence && x.workspaceId === p.workspace,
  );
  if (pub?.id === event.id) {
    item.reports.push(proof(r, pub, false, existing[0]?.externalPublicationId ?? undefined));
  }
  if (pub?.id === event.id || (component && event.values.externalId)) {
    const entry = component ? event : pub!;
    const externalId =
      entry.values.externalId?.trim() ||
      (!component ? existing[0]?.externalPublicationId : null) ||
      null;
    const key = component ? 'PUB-' + item.id + '-P' + component : 'PUB-' + item.id;
    const linked = existing.find((x) => x.externalPublicationId === externalId);
    const duplicated =
      existing.some((x) => x.externalPublicationId && x.externalPublicationId !== externalId) &&
      !component &&
      !!externalId;
    const recordId = linked?.id ?? (duplicated ? key + '-' + idx : key);
    const report = item.reports.at(-1);
    const verified = !component && !flow.conflict && report?.outcome === 'Verified within scope';
    const rec: PublicationRecord = {
      id: recordId,
      workspaceId: p.workspace,
      releasePackageRevisionRef: r.id,
      destinationChannelRef: entry.destination,
      publicationIntentRef: p.occurrence,
      operationRef: a.operation,
      attemptRefs: item.attempts.map((x) => x.id),
      providerIdempotencySupported: false,
      externalPublicationId: externalId,
      externalUrl: null,
      receiptRefs: item.events.filter((x) => x.component === component).map((x) => x.id),
      executionState: 'completed',
      publicationOutcome:
        entry.kind === 'withdrawn'
          ? 'removed'
          : entry.kind === 'restricted'
            ? 'unavailable'
            : 'published',
      verificationState: verified
        ? 'verified'
        : entry.origin === 'user'
          ? 'user-reported'
          : report?.outcome === 'Mismatch'
            ? 'verification-failed'
            : 'pending',
      reconciliationState: verified ? 'resolved' : 'required',
      publishedAt: entry.values.publishedAt ?? null,
      lastVerifiedAt: verified ? entry.observed : null,
      origin: 'synthetic-fixture',
    };
    d.publicationRecords = [
      ...d.publicationRecords
        .filter((x) => x.id !== rec.id)
        .map((x) =>
          flow.conflict && existing.includes(x)
            ? {
                ...x,
                reconciliationState: 'required' as const,
                verificationState: 'unknown' as const,
              }
            : x,
        ),
      freeze(rec),
    ];
    d.publicationReceipts.push(
      freeze({
        id,
        publicationRecordRef: rec.id,
        operationRef: a.operation,
        attemptRef: a.id,
        destinationChannelRef: entry.destination,
        kind: entry.origin === 'user' ? 'user-reported' : 'synthetic',
        externalPublicationId: externalId,
        evidenceRefs: [event.support],
        summary: 'Simulated ' + kind,
        observedAt: now,
        origin: 'synthetic-fixture',
      }),
    );
  }
}
export function deliver(d: Dataset, item: Release, ws: string, kind: Step, input: Input = {}) {
  const x = inspect(d, item, ws);
  if (!x.attempt || ws !== x.p.workspace) throw Error('Missing scoped attempt');
  const allowed: Partial<Record<Step | 'queued', Step[]>> = {
    dispatching: ['uploading', 'scheduled'],
    uploading: ['upload complete'],
    'upload complete': ['processing'],
    processing: ['observed'],
    scheduled: ['processing'],
    'manual handoff': ['acknowledged', 'attested'],
    acknowledged: ['attested'],
    attested: ['observed'],
    unknown: ['observed', 'absence confirmed'],
    failed: ['absence confirmed', 'observed'],
    'cancel requested': ['cancelled', 'observed', 'unknown'],
    observed: ['observed', 'withdrawn', 'restricted'],
    partial: ['partial'],
  };
  const active = [
    'dispatching',
    'uploading',
    'upload complete',
    'processing',
    'scheduled',
  ].includes(x.flow.state);
  if (kind === 'cancel requested' && x.attempt.dispatch.route !== 'direct')
    throw Error('Cancellation unsupported');
  if (
    !allowed[x.flow.state]?.includes(kind) &&
    !(active && ['failed', 'unknown', 'cancel requested'].includes(kind)) &&
    !(kind === 'unknown' && x.stage === 'Manual')
  )
    throw Error('Transition rejected · ' + x.flow.state + ' → ' + kind);
  if (
    kind === 'attested' &&
    (!input.values?.destination ||
      !input.values.visibility ||
      !input.values.publishedAt ||
      !Number.isFinite(utc(input.values.publishedAt)) ||
      !input.support?.trim())
  )
    throw Error('Confirm the destination, visibility, evidence and UTC time');
  if (
    kind === 'absence confirmed' &&
    (x.flow.conflict || x.records.length || !input.support?.trim())
  )
    throw Error('Reliable evidence of prior failure required');
  if (kind === 'partial') throw Error('Inspect individual components');
  append(d, item, kind, input);
  if (
    (['Reconcile', 'Manual'].includes(x.stage) || kind === 'observed' || kind === 'withdrawn') &&
    kind !== 'acknowledged'
  )
    recordDecision(d, item, ws);
}
export function observe(
  d: Dataset,
  item: Release,
  ws: string,
  mutation: Partial<Observation> = {},
) {
  const r = item.attempts.at(-1)!.revision;
  deliver(d, item, ws, 'observed', {
    values: {
      ...expected(r),
      externalId: 'SYN-' + item.id,
      publishedAt: d.evaluationClockIso,
      ...mutation,
    },
  });
}
export function recordDecision(d: Dataset, item: Release, ws: string) {
  const x = inspect(d, item, ws);
  if (!x.attempt || x.p.workspace !== ws) throw Error('No scoped attempt');
  const decision = x.flow.conflict
    ? 'Conflicting evidence · escalate'
    : x.flow.retry
      ? 'Failure confirmed · request independent retry review'
      : x.verifiedObservation
        ? 'Matched and linked · no replay'
        : x.report?.outcome === 'Mismatch'
          ? 'Discrepancy · propose correction'
          : x.flow.state === 'partial'
            ? x.units.some((u) => u.status.startsWith('Unknown'))
              ? 'Preserve confirmed components · investigate post 4'
              : 'Preserve linked posts · review remaining authorization'
            : 'Insufficient evidence · hold and investigate';
  item.reconciliations.push(
    freeze({
      attempt: x.attempt.id,
      decision,
      candidates: x.flow.candidates,
      reviewer: 'Simulated operator',
      evidence: x.log.map((x) => x.id),
      when: d.evaluationClockIso,
    }),
  );
}
export function replayReceipt(d: Dataset, item: Release, ws: string, late: boolean) {
  const e = item.events.at(-1);
  if (!e || ws !== item.head.payload.workspace) throw Error('No receipt to replay');
  if (late)
    append(d, item, 'processing', {
      occurred: new Date(utc(d.evaluationClockIso) - 5000).toISOString(),
    });
  else append(d, item, e.kind, { sourceId: e.sourceId, occurred: e.occurred, values: e.values });
}
export function partialFixture(d: Dataset, item: Release, ws: string) {
  if (
    item.head.payload.format.kind !== 'thread' ||
    !item.simulation ||
    item.attempts.length ||
    ws !== item.head.payload.workspace
  )
    throw Error('Only unused thread rehearsal supported');
  seedAttempt(d, item);
  for (let j = 1; j <= 3; j++)
    append(d, item, 'partial', {
      component: j,
      values: { externalId: 'SYN-' + item.id + '-P' + j, publishedAt: d.evaluationClockIso },
    });
  append(d, item, 'partial', { component: 4, support: 'Post 4 response lost' });
  recordDecision(d, item, ws);
}
export function reconcileComponent(d: Dataset, item: Release, ws: string) {
  const x = inspect(d, item, ws);
  const unknown = x.units.find((u) => u.status.startsWith('Unknown'));
  if (ws !== x.p.workspace || !item.simulation || x.flow.state !== 'partial' || !unknown)
    throw Error('No unresolved rehearsal component');
  append(d, item, 'partial', {
    component: unknown.index,
    values: {
      externalId: 'SYN-' + item.id + '-P' + unknown.index,
      publishedAt: d.evaluationClockIso,
    },
    support: 'Synthetic platform lookup',
  });
  recordDecision(d, item, ws);
}
export function passport(d: Dataset, item: Release) {
  const attempt = item.attempts.at(-1);
  const r = attempt?.dispatch.route === 'manual' ? attempt.revision : item.head,
    p = r.payload;
  return {
    simulation: true,
    locked: item.history.some((h) => h.id === r.id),
    attempt: attempt?.id ?? null,
    revision: r.id,
    fingerprint: r.fingerprint,
    payload: p,
    available: ['release-manifest.json'],
    missingFiles: p.media.map((m) => m.ref),
    unavailableInFixture: p.media
      .filter((m) => !available(d, p.workspace, m.ref, item.risk))
      .map((m) => m.ref),
    assignee: 'Content operations · local reviewer',
    instructions:
      'Reference only. Obtain approved originals and confirm rights, destination, disclosure and visibility. Record evidence separately.',
    confirmation: [
      'destination',
      'visibility',
      'publishedAt',
      'externalId if known',
      'evidence reference',
    ],
  };
}
export const corrections = [
  'Change visibility',
  'Amend metadata',
  'Separate correction',
  'Replace publication',
  'Withdraw publication',
  'Rights review',
  'Document no action',
] as const;
export type Correction = (typeof corrections)[number];
export function correctionPreview(d: Dataset, x: Row, action: Correction) {
  const payload = x.attempt?.revision.payload ?? x.p;
  const i = payload.intent;
  const operation =
    action === 'Withdraw publication'
      ? 'delete-post'
      : action === 'Change visibility' || action === 'Amend metadata'
        ? 'update-post'
        : action === 'Rights review' || action === 'Document no action'
          ? null
          : 'publish';
  const snapshot = operation
    ? d.v28Connected.currentSnapshots.find(
        (s) =>
          s.destinationRef === i.destinationChannelRef &&
          s.connectionRef === i.connectionRouteRef &&
          s.operation === operation,
      )
    : null;
  const now = utc(d.evaluationClockIso);
  const support = !operation
    ? 'Review only'
    : !x.records.length ||
        x.flow.conflict ||
        x.records.some((p) => !p.externalPublicationId || p.publicationOutcome !== 'published')
      ? 'Confirm external identity'
      : !snapshot
        ? 'Unknown capability'
        : snapshot.technicalAvailability !== 'supported' || snapshot.grantStatus !== 'granted'
          ? 'Restricted or unsupported'
          : !(utc(snapshot.observedAt) <= now) ||
              !snapshot.expiresAt ||
              !(utc(snapshot.expiresAt) > now)
            ? 'Refresh evidence'
            : 'Fixture support only';
  return {
    operation,
    capability: snapshot?.id ?? null,
    support,
    execution: 'Proposal only. Separate authorization required.',
  };
}
export function decideProposal(
  d: Dataset,
  item: Release,
  ws: string,
  id: string,
  state: 'Reviewed' | 'Rejected',
) {
  const proposal = item.proposals.find((p) => p.id === id);
  if (
    !proposal ||
    item.head.payload.workspace !== ws ||
    item.proposalReviews.some((r) => r.id === id)
  )
    throw Error('Review already recorded or out of scope');
  item.proposalReviews.push(
    freeze({ id, state, at: d.evaluationClockIso, by: 'Simulated editor' }),
  );
}
export function propose(
  d: Dataset,
  item: Release,
  ws: string,
  action: Correction,
  reason: string,
  change: string,
) {
  const x = inspect(d, item, ws);
  if (
    !corrections.includes(action) ||
    ws !== x.p.workspace ||
    !x.records.length ||
    !reason.trim() ||
    !change.trim()
  )
    throw Error('A publication, rationale and proposed change are required');
  const affected = d.publicationRecords
    .filter((rec) => rec.workspaceId === ws && rec.publicationIntentRef === x.p.occurrence)
    .map((rec) => rec.id);
  item.proposals.push(
    freeze({
      id: 'FIX-' + item.id + '-' + (item.proposals.length + 1),
      revision: x.attempt?.revision.id ?? x.r.id,
      action,
      preview: correctionPreview(d, x, action),
      reason,
      change,
      affected,
      evidence: x.log.map((e) => e.id),
      requiresSeparateAuthorization: true,
      state: 'Draft',
    }),
  );
}
export function escalate(d: Dataset, item: Release, ws: string) {
  const x = inspect(d, item, ws);
  if (ws !== x.p.workspace || !x.attempt) throw Error('No affected operation');
  const proposal = incident(
    x.attempt.revision,
    item.events,
    d.evaluationClockIso,
    x.report?.outcome ?? x.flow.state,
  );
  if (!d.incidents.some((z) => z.id === proposal.id)) d.incidents.push(proposal);
  return proposal.id;
}

/**
 * Permanently revokes active authorizations on un-dispatched Publishing V30 releases referencing
 * a changed Calendar window, ensuring that restoring previous schedule values later can NEVER
 * silently reactivate a revoked authorization while preserving historical delivery evidence untouched.
 */
export function invalidatePublishingAuthorizationsForCalendarChange(
  d: Dataset,
  items: readonly Release[],
  workspace: string,
  calendarEventId: string,
): {
  readonly invalidatedReleaseIds: readonly string[];
  readonly invalidatedAuthorizationIds: readonly string[];
  readonly preservedHistoricalReleaseIds: readonly string[];
} {
  const affectedRevs = new Set<string>();
  const invalidatedReleaseIds: string[] = [];
  const preservedHistoricalReleaseIds: string[] = [];

  for (const item of items) {
    const p = item.head.payload;
    if (p.workspace !== workspace || p.window.ref !== calendarEventId) continue;
    const hasHistory =
      item.attempts.length > 0 ||
      item.events.length > 0 ||
      d.publicationRecords.some(
        (rec) => rec.workspaceId === workspace && rec.publicationIntentRef === p.occurrence,
      );
    if (hasHistory) {
      preservedHistoricalReleaseIds.push(item.id);
      continue;
    }
    affectedRevs.add(item.head.id);
    for (const h of item.history) {
      if (h.payload.window.ref === calendarEventId) affectedRevs.add(h.id);
    }
    invalidatedReleaseIds.push(item.id);
  }

  const invalidatedAuthorizationIds: string[] = [];
  if (affectedRevs.size > 0) {
    d.authorizations = d.authorizations.map((auth) => {
      if (affectedRevs.has(auth.releaseRevisionRef) && !auth.revoked) {
        invalidatedAuthorizationIds.push(auth.id);
        return freeze({ ...auth, revoked: true });
      }
      return auth;
    });
  }

  return {
    invalidatedReleaseIds,
    invalidatedAuthorizationIds,
    preservedHistoricalReleaseIds,
  };
}
