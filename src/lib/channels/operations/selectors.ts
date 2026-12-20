import {
  cases,
  caps,
  events,
  detected,
  min,
  severities,
  type Ctx,
  type Case,
  type Mode,
  type Desk,
} from './domain.ts';
import {
  computeOperationalBlastRadius,
  evaluateContinuityEligibility,
  channels,
  evaluateCapabilityHealth,
  channelName,
} from './impact.ts';
import {
  calculateDataRecoveryCoverage,
  evaluateReconciliationEvidence,
  evaluateRecoveryVerification,
  evaluateRetrySafety,
  validatePartialRecoveryPassport,
  evaluateClosureEligibility,
} from './safety.ts';
type Matrix = ReturnType<typeof evaluateCapabilityHealth>[];
type Work = ReturnType<typeof evaluateContinuityEligibility>[];
const exposed = (w: Work[number]) => w.slack !== null && w.slack <= 480;
export function calculateReliabilityMetrics(q: Ctx, list: Case[], matrix: Matrix, work: Work) {
  const rows = list.filter((x) => !x.mergedInto),
    ops = rows.filter((x) => x.op).map((x) => evaluateReconciliationEvidence(q, x));
  const gaps = rows.flatMap((x) => x.gaps),
    data = calculateDataRecoveryCoverage(gaps);
  function ratio(n: number, total: number) {
    return total ? n + ' / ' + total : 'Unknown';
  }
  function mean(values: (number | null)[]) {
    const eligible = values.filter((v): v is number => v !== null && v >= 0);
    return eligible.length
      ? Math.round(eligible.reduce((a, b) => a + b, 0) / eligible.length / min) +
          ' min · ' +
          eligible.length +
          ' / ' +
          values.length
      : 'Unknown';
  }
  return [
    [
      'Verified operations',
      ratio(ops.filter((r) => r.outcome === 'Verified success').length, ops.length),
      'Matched unique receipts / observed intents, including uncertain outcomes.',
    ],
    [
      'Unknown outcomes',
      ratio(ops.filter((r) => r.unknown).length, ops.length),
      'Unresolved or partial outcomes / observed intents.',
    ],
    [
      'Detection',
      mean(rows.map((x) => (x.first === null ? null : detected(x) - x.first))),
      'Mean from first known observation to detection.',
    ],
    [
      'Acknowledgment',
      mean(rows.map((x) => (x.ack === null ? null : x.ack - detected(x)))),
      'Mean from detection to triage.',
    ],
    [
      'Verified recovery',
      mean(rows.map((x) => (x.verified === null ? null : x.verified - detected(x)))),
      'Mean from detection to passed review for closed incidents.',
    ],
    [
      'Recurrence',
      ratio(rows.filter((x) => x.recurrences).length, rows.length),
      'Reopened at least once / cases.',
    ],
    [
      'Health coverage',
      ratio(
        matrix.filter((h) => !['Stale', 'Unknown', 'N/A'].includes(h.state)).length,
        matrix.filter((h) => h.state !== 'N/A').length,
      ),
      'Fresh known cells / applicable cells. Sync and backfill use read projections.',
    ],
    [
      'Sync completeness',
      ratio(data.covered, data.expected),
      'Unique slots / known expected slots. Excluded unknown intervals · ' +
        (gaps.length - data.known),
    ],
    [
      'Historical gaps',
      gaps.length ? data.minutes + ' min' : 'Unknown',
      'Duration of intervals with any missing or unknown coverage, per affected stream.',
    ],
    [
      'Deadline exposure',
      ratio(work.filter(exposed).length, work.filter((w) => w.slack !== null).length),
      'Slack ≤ 8 h / estimable releases. Missing estimates · ' +
        work.filter((w) => w.slack === null).length,
    ],
  ] as const;
}
export function model(q: Ctx) {
  const { s, d } = q,
    f = s.filters;
  const all = cases(q),
    pool = all.filter(
      (x) =>
        detected(x) <= s.now &&
        detected(x) >= s.now - f.days * 1440 * min &&
        (!f.channel || x.channel === f.channel) &&
        (!f.phase || x.phase === f.phase) &&
        (!f.category || x.category === f.category) &&
        (!f.severity || x.severity === f.severity) &&
        [
          x.id,
          x.title,
          x.category,
          x.book,
          x.channel,
          channelName(q, x.channel),
          x.responsibleOwner,
          ...x.affectedReleaseRefs,
          ...x.evidenceRefs,
        ]
          .join(' ')
          .toLowerCase()
          .includes(f.search.toLowerCase().trim()),
    );
  const filtered = !!(f.phase || f.category || f.severity || f.search.trim());
  const destinations = channels(q).filter(
    (c) =>
      (!f.channel || c.id === f.channel) && (!filtered || pool.some((x) => x.channel === c.id)),
  );
  const matrix = destinations.flatMap((c) =>
    caps.map((cap) => evaluateCapabilityHealth(q, c.id, cap)),
  );
  const work = d.releasePackages
    .filter((r) => r.workspaceId === s.ws && destinations.some((c) => c.id === r.targetChannelRef))
    .map((r) => evaluateContinuityEligibility(q, r.revisionId));
  const visible = pool.filter((x) => !x.mergedInto);
  const active = visible.filter((x) => x.phase !== 'Closed'),
    risk = work.filter((w) => !['Continue', 'Limited'].includes(w.disposition)),
    degraded = matrix.filter((h) =>
      ['Degraded', 'Unavailable', 'Restricted', 'Stale'].includes(h.state),
    );
  const unknown = active.filter((x) => x.op && evaluateReconciliationEvidence(q, x).unknown);
  const verified = visible.filter((x) => x.phase === 'Closed' && x.verified !== null);
  const deadlines = work.filter(exposed);
  const metrics: [string, Mode, string[], string][] = [
    [
      'Active incidents',
      'Incident Focus',
      active.map((x) => x.id),
      'Open cases, excluding grouped duplicates.',
    ],
    [
      'At-risk releases',
      'Creative Continuity',
      risk.map((w) => w.ref),
      'Scoped releases held or requiring an owner decision.',
    ],
    [
      'Degraded capabilities',
      'Capability Health',
      degraded.map((h) => h.id + ' · ' + h.cap),
      'Degraded, unavailable, restricted or stale cells among ' + matrix.length + '.',
    ],
    [
      'Unknown outcomes',
      'Reconciliation',
      unknown.map((x) => x.id),
      'Unresolved or partial submissions among ' +
        visible.filter((x) => x.op).length +
        ' observed intents.',
    ],
    [
      'Verified recoveries',
      'Incident Focus',
      verified.map((x) => x.id),
      'Closed cases with a recorded verification time.',
    ],
    [
      'Deadline exposure',
      'Creative Continuity',
      deadlines.map((w) => w.ref),
      'Slack of 8 hours or less. Unknown slack · ' + work.filter((w) => w.slack === null).length,
    ],
  ];
  const metric = metrics.find((m) => m[0] === f.metric);
  const activity = (x: Case) => events(q, x).at(-1)?.at ?? detected(x);
  const list = pool
    .filter(
      (x) =>
        !metric ||
        !['Incident Focus', 'Reconciliation'].includes(metric[1]) ||
        metric[2].includes(x.id),
    )
    .sort((a, b) =>
      f.sort === 'Activity'
        ? activity(b) - activity(a)
        : f.sort === 'Newest'
          ? detected(b) - detected(a)
          : severities.indexOf(a.severity) - severities.indexOf(b.severity),
    );
  const x = list.find((c) => c.id === s.selected) ?? list[0];
  const works =
    metric?.[1] === 'Creative Continuity' ? work.filter((w) => metric[2].includes(w.ref)) : work;
  const selected =
    works.find((w) => w.ref === s.work) ??
    works.find((w) => x?.affectedReleaseRefs.includes(w.ref)) ??
    works[0];
  const shown = metric?.[1] === 'Capability Health' ? degraded : matrix;
  const cell =
    shown.find((h) => h.id === s.cell?.channel && h.cap === s.cell.cap) ??
    shown.find((h) => h.id === x?.channel && h.cap === x?.cap) ??
    shown[0];
  const kpis = metrics.map(([name, mode, refs, description], i) => ({
    name,
    mode,
    refs,
    description,
    count:
      !destinations.length ||
      (i === 5 && !work.some((w) => w.slack !== null)) ||
      (i === 3 && !visible.some((x) => x.op))
        ? null
        : refs.length,
  }));
  const insights = calculateReliabilityMetrics(q, pool, matrix, work);
  return {
    list,
    all,
    matrix,
    destinations,
    cell,
    works,
    selected,
    kpis,
    metric,
    insights,
    x,
    activity,
    stats: {
      active: active.length,
      critical: active.filter((x) => x.severity === 'critical').length,
      unknown: unknown.length,
    },
  };
}
export function focus(q: Ctx, x: Case) {
  const timeline = q.s.events
    .filter(
      (e) =>
        e.ws === q.s.ws &&
        (e.incident === x.id || cases(q).some((y) => y.mergedInto === x.id && y.id === e.incident)),
    )
    .sort((a, b) => a.at - b.at);
  const impact = computeOperationalBlastRadius(q, x),
    node = impact.find((o) => o.ref === q.s.node) ?? impact[0];
  const checks =
      x.phase === 'Closed' ? (x.review?.checks ?? []) : evaluateRecoveryVerification(q, x),
    retry =
      x.running === 'retry'
        ? {
            ok: false,
            reason: 'Wait for the current isolated operation to finish.',
            refs: [],
            code: 'IN PROGRESS',
          }
        : evaluateRetrySafety(q, x),
    passport = validatePartialRecoveryPassport(q, x),
    closure = evaluateClosureEligibility(q, x),
    outcome = evaluateReconciliationEvidence(q, x);
  const issues = checks.filter((c) => c.mandatory && c.result !== 'Pass');
  const advice: {
    label: string;
    mode: Mode;
    owner: string;
    why: string;
    limit: string;
    refs: string[];
  }[] = [];
  function hint(
    label: string,
    mode: Mode,
    owner: string,
    why: string,
    limit: string,
    refs: string[] = [...x.evidenceRefs],
  ) {
    advice.push({ label, mode, owner, why, limit, refs });
  }
  if (x.phase === 'Closed')
    hint(
      'Propose a regression test',
      'Postmortem',
      'Evolution Lab',
      'Preserve the failure context before review.',
      'Mitigation does not establish a technical fix.',
    );
  if (outcome.unknown)
    hint(
      'Reconcile the delivery',
      'Reconciliation',
      'Publishing',
      'A second submission risks a duplicate.',
      'A response may have been lost.',
      [latest(x)],
    );
  if (x.fault === 'Restricted')
    hint(
      'Check permission scope',
      'Capability Health',
      'Connected Channels',
      'Delivery is conditional on the exact route.',
      'A valid connection alone is insufficient.',
    );
  if (x.gaps.length)
    hint(
      'Review missing intervals',
      'Reliability',
      'Audience',
      'Downstream snapshots may be incomplete.',
      'Some intervals may be unrecoverable.',
      x.gaps.map((g) => g.id),
    );
  if (x.phase === 'Remediating')
    hint(
      'Review limited read access',
      'Recovery',
      'Governance',
      'Consider independent read work.',
      'A valid read probe cannot authorize publication.',
    );
  if (issues.length && x.phase !== 'Closed')
    hint(
      'Inspect verification evidence',
      'Recovery',
      'Operations',
      issues[0].name + ' needs review.',
      'The owner response may be delayed.',
    );
  if (x.phase !== 'Closed')
    hint(
      'Contain this route',
      'Creative Continuity',
      'Distribution',
      'Protect independent work.',
      'Release approval stays with its owner.',
    );
  hint(
    'Investigate shared dependencies',
    'Incident Focus',
    'Operations',
    x.dependency + ' may explain related symptoms.',
    'Coincidence remains possible.',
  );
  return { x, timeline, impact, node, checks, retry, passport, closure, outcome, advice, issues };
}
function latest(x: Case) {
  return x.attempts.at(-1) ?? x.op?.attempt ?? x.id;
}
export type Props = {
  q: Ctx;
  s: Desk;
  m: ReturnType<typeof model>;
  a: ReturnType<typeof focus>;
  x: Case;
  small: boolean;
};
