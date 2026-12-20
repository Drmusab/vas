import { demoWorkspace, utc } from '../publishing/contract.ts';
import type { ChannelsFixtureDataset, ChannelIncident } from '../domain.ts';
import {
  type Desk,
  type Case,
  type Cap,
  type Operation,
  type Ctx,
  type Health,
  type Category,
  type Phase,
  type Gap,
  type StepSpec,
  bookRef,
  filters,
  categories,
  lock,
  log,
  min,
  scope,
} from './domain.ts';
type Seed = [
  string,
  string,
  ChannelIncident['kind'],
  string,
  Category,
  Cap,
  Health,
  Phase,
  number,
  string,
  string?,
];
// Targets refer to the canonical channel and release registry. Only the rehearsal observations are synthetic.
const examples: Seed[] = [
  [
    '4517',
    'Shorts dispatch lost its response',
    'missing-remote-receipt',
    'CHN-YT-SHORTS',
    'Unknown outcome',
    'publish',
    'Restricted',
    'Investigating',
    37,
    'A second submission could duplicate the launch.',
    'REL-ST024-YTS-r1',
  ],
  [
    '4518',
    'Instagram publish permission drift',
    'capability-revoked',
    'CHN-IG-REELS',
    'Permission drift',
    'publish',
    'Restricted',
    'Investigating',
    28,
    'Publishing is held. Reading audience metrics remains independent.',
    'REL-ST024-IG-r1',
  ],
  [
    '4519',
    'Comment synchronization delayed',
    'data-sync-gap',
    'CHN-YT-MAIN',
    'Sync delay',
    'read-comments',
    'Degraded',
    'Triaged',
    32,
    'Historical comment coverage is incomplete.',
  ],
  [
    '4520',
    'Feed index lag',
    'data-sync-gap',
    'CHN-YT-MAIN',
    'Sync delay',
    'read-comments',
    'Degraded',
    'Detected',
    29,
    'A second lag alert needs correlation review.',
  ],
  [
    '4521',
    'Provider status lookup delayed',
    'rate-limit',
    'CHN-IG-REELS',
    'Provider unavailability',
    'read-publication-status',
    'Degraded',
    'Contained',
    30,
    'Outcome verification on this route is delayed.',
  ],
  [
    '4522',
    'Provider read queue delayed',
    'rate-limit',
    'CHN-FB-VIDEO',
    'Provider unavailability',
    'sync',
    'Degraded',
    'Investigating',
    31,
    'Dashboard freshness is uncertain across a shared provider.',
  ],
  [
    '4523',
    'Downstream evidence check failed',
    'data-sync-gap',
    'CHN-YT-MAIN',
    'Verification failure',
    'sync',
    'Degraded',
    'Contained',
    91,
    'An analytics consumer rejected the latest checkpoint.',
  ],
  [
    '4524',
    'Archive coverage interrupted',
    'data-sync-gap',
    'CHN-IG-REELS',
    'Historical gap',
    'backfill',
    'Degraded',
    'Contained',
    123,
    'Some historical intervals have no usable source identifiers.',
  ],
  [
    '4525',
    'Analytics read recovered',
    'data-sync-gap',
    'CHN-YT-SHORTS',
    'Sync delay',
    'read-analytics',
    'Degraded',
    'Closed',
    350,
    'A prior analytics delay was verified and closed.',
  ],
  [
    '4526',
    'Recovery approval expired',
    'authorization-invalidated',
    'CHN-YT-SHORTS',
    'Credential expiration',
    'sync',
    'Restricted',
    'Contained',
    175,
    'Review is required before refreshing the read projection.',
  ],
  [
    '4527',
    'Unresolved campaign dependency',
    'destination-mismatch',
    'CHN-LI-MAIN',
    'Dependency failure',
    'publish',
    'Unknown',
    'Detected',
    88,
    'Distribution has no current route proof.',
    'REL-ST024-LI-r1',
  ],
];
const fallback: Partial<Record<ChannelIncident['kind'], Category>> = {
  'policy-conflict': 'Policy restriction',
  'authentication-expired': 'Credential expiration',
  'missing-remote-receipt': 'Unknown outcome',
  'remote-state-changed': 'Verification failure',
  'partial-release': 'Partial delivery',
  'manual-handoff-pending': 'Partial delivery',
  'rate-limit': 'Rate limit',
  'data-sync-gap': 'Sync delay',
  'duplicate-publication-risk': 'Duplicate suspicion',
  'revision-mismatch': 'Adapter mismatch',
};
export function evaluateIncidentSeverity(
  category: Category,
  criticalLaunch: boolean,
  affected: number,
) {
  if (criticalLaunch && affected > 0) return 'critical';
  if (
    affected > 1 ||
    [
      'Policy restriction',
      'Permission drift',
      'Provider unavailability',
      'Dependency failure',
      'Unknown outcome',
    ].includes(category)
  )
    return 'high';
  return category === 'Historical gap' || category === 'Credential expiration' ? 'low' : 'medium';
}
function base(
  ws: string,
  t: number,
  [key, title, kind, channel, category, , , , age, businessImpact, release]: Seed,
): ChannelIncident {
  return {
    id: 'INC-' + key,
    workspaceId: ws,
    kind,
    title,
    businessImpact,
    severity: evaluateIncidentSeverity(category, key === '4517', release ? 1 : 0),
    affectedReleaseRefs: release ? [release] : [],
    affectedDestinationRefs: [channel],
    operationRefs: key === '4517' ? ['SIM-DISPATCH-4517'] : [],
    runsObservabilityTraceRef: null,
    evolutionLabCaseProposalId: null,
    evidenceRefs: ['SIGNAL-' + key],
    responsibleOwner: 'Channel operations',
    recommendedNextStep: 'Review evidence and scope before containment.',
    status: 'detected',
    createdAt: new Date(t - age * min).toISOString(),
  };
}
function gaps(t: number, id: string): Gap[] {
  return (
    ['Complete', 'Missing', 'Partial', 'Unknown', 'Backfilling', 'Unrecoverable'] as const
  ).map((state, j) => ({
    id: (id === 'INC-4524' ? 'GAP-' : id + '-GAP-') + j,
    start: t - (7 - j) * 30 * min,
    end: t - (6 - j) * 30 * min,
    state,
    slots: j === 3 ? null : 6,
    covered: [6, 0, 3, null, 2, 0][j],
    duplicates: j === 2 ? 1 : 0,
    stableIds: j !== 3,
    compatible: j !== 3,
    retain: j !== 5,
    owner: 'Audience',
    version: 'Window v1',
    followUp: '',
    mandatory: j === 1,
  }));
}
function enrich(q: Ctx, record: ChannelIncident, seed?: Seed): Case {
  const { s, d } = q,
    id = record.id,
    t = utc(record.createdAt),
    channel = record.affectedDestinationRefs[0];
  const category = seed?.[4] ?? fallback[record.kind] ?? 'Publishing failure';
  const cap =
    seed?.[5] ?? (record.kind === 'remote-state-changed' ? 'read-publication-status' : 'publish');
  const phase = seed?.[7] ?? (record.status === 'detected' ? 'Detected' : 'Investigating');
  const pub = d.publicationRecords.find(
    (p) =>
      p.workspaceId === s.ws &&
      p.publicationOutcome === 'outcome-unknown' &&
      record.evidenceRefs.includes(p.id),
  );
  const release = record.affectedReleaseRefs[0] ?? '';
  const synthetic = id === 'INC-4517',
    isPartial = category === 'Partial delivery' && record.operationRefs.length > 0;
  const op: Operation | null =
    synthetic ||
    pub ||
    isPartial ||
    category === 'Unknown outcome' ||
    record.id.startsWith('INC-PUB-')
      ? {
          workspaceId: s.ws,
          publicationIntentRef:
            pub?.publicationIntentRef ??
            (synthetic ? 'SIM-INTENT-4517' : (record.operationRefs[0] ?? id)),
          destinationChannelRef: channel,
          releasePackageRevisionRef: release,
          operationRef: pub?.operationRef ?? record.operationRefs[0] ?? id,
          attempt:
            pub?.attemptRefs[0] ??
            (synthetic ? 'SIM-ATT-4517' : (record.evidenceRefs.at(-1) ?? id)),
          submitted: t - 2 * min,
          contract: synthetic ? 'SIM-SHORT-54 · isolated preview · dedup v1' : null,
          fingerprint:
            d.releasePackages.find((r) => r.workspaceId === s.ws && r.revisionId === release)
              ?.releaseFingerprint ?? '',
          fixture: synthetic ? 'absent' : pub ? 'existing' : isPartial ? 'partial' : 'unresolved',
          budget: synthetic ? 2 : 0,
        }
      : null;
  const dependency = category === 'Provider unavailability' ? 'META-READ' : channel + '/' + cap;
  const signals = [
    {
      id: record.evidenceRefs[0] ?? 'S-' + id,
      owner: id,
      observed: t - 2 * min,
      description: record.businessImpact,
    },
    {
      id: 'CHECK-' + id,
      owner: id,
      observed: t - min,
      description: op
        ? 'Acknowledgment trail is incomplete.'
        : 'Independent route sampled without a matching outage.',
    },
  ];
  const isGap = category === 'Historical gap' || id === 'INC-4519';
  const b = s.books.find((b) => b.kind === (op ? 'Delivery' : isGap ? 'Coverage' : 'Service'))!;
  const x: Case = {
    ...record,
    revision: 0,
    status:
      phase === 'Contained'
        ? 'recovery-proposed'
        : phase === 'Detected'
          ? 'detected'
          : 'under-review',
    category,
    channel,
    cap,
    phase,
    fault:
      seed?.[6] ??
      (record.kind === 'manual-handoff-pending'
        ? 'Manual only'
        : record.kind === 'policy-conflict'
          ? 'Restricted'
          : 'Degraded'),
    first: signals[0].observed,
    ack: phase === 'Detected' ? null : t + min,
    restored: null,
    verified: null,
    closed: null,
    recurrences: 0,
    signals,
    related: [],
    mergedInto: null,
    dependency,
    unknownDependency: category === 'Dependency failure',
    op,
    lookups: [],
    attempts: [],
    cooldown: 0,
    completed: null,
    hardStop:
      category === 'Policy restriction' ||
      record.kind === 'manual-handoff-pending' ||
      record.kind === 'authentication-expired',
    failDownstream: id === 'INC-4523',
    causes: [
      {
        label: op ? 'Lost provider acknowledgment' : 'Route or scope degradation',
        status: 'Investigating',
        for: [signals[0].id],
        against: [],
        need: 'Owner trace confirming the mechanism',
      },
      {
        label: 'Provider-wide disruption',
        status: 'Proposed',
        for: [signals[0].id],
        against: [signals[1].id],
        need: 'Multi-route status evidence',
      },
    ],
    book: bookRef(b),
    generation: 1,
    grant: null,
    probe: null,
    passport: null,
    running: null,
    failure: '',
    review: null,
    gaps: isGap ? gaps(t, id) : [],
    draft: {
      plan: op
        ? 'Reconcile the pinned attempt before one isolated validation.'
        : 'Contain this capability and request a scoped check.',
      continuity: 'Hold affected work pending owner review. Preserve independent work.',
      summary: record.businessImpact,
      worked: '',
      failed: '',
      prevention: '',
      owner: record.responsibleOwner,
    },
    undo: [],
    redo: [],
    reviewedDraft: null,
  };
  log(
    q,
    x,
    'Detection',
    record.businessImpact,
    [...record.evidenceRefs],
    record.responsibleOwner,
    x.first ?? t,
    t,
  );
  if (x.ack)
    log(q, x, 'Triage', phase + ' · ' + x.cap, [signals[1].id], x.responsibleOwner, x.ack, x.ack);
  if (id === 'INC-4526') {
    x.grant = lock({
      id: 'G-EXPIRED',
      scope: scope(x),
      issued: t + 3 * min,
      expires: t + 63 * min,
      effects: ['probe', 'verify', 'repair'],
      reviewer: 'Demo reviewer',
    });
    s.grants.push(x.grant);
    log(
      q,
      x,
      'Authorization',
      'Previous authorization expired.',
      [x.grant.id],
      'Demo reviewer',
      t + 3 * min,
      t + 3 * min,
    );
  }
  if (phase === 'Closed') {
    x.restored = t + 20 * min;
    x.verified = t + 46 * min;
    x.closed = t + 47 * min;
    x.status = 'closed';
    log(
      q,
      x,
      'Verification',
      'Historical route and stability checks passed.',
      ['PROOF-4525'],
      'Demo reviewer',
      x.verified,
      x.verified,
    );
    log(
      q,
      x,
      'Closure',
      'Read access verified. Monitor recurrence.',
      ['PROOF-4525'],
      'Demo reviewer',
      x.closed,
      x.closed,
    );
  }
  return x;
}
function procedure(delivery: boolean): StepSpec[] {
  const steps: StepSpec[] = [
    {
      effect: 'restore access',
      condition: 'Restricted capability',
      impact: 'Request a scoped permission check',
      receipt: 'Route response',
      stop: 'Policy denial or outdated approval',
    },
    {
      effect: 'probe',
      condition: 'Other capability states',
      impact: 'Inspect only the named route',
      receipt: 'Read probe',
      stop: 'Unknown target',
    },
    {
      effect: 'limited read',
      condition: 'Optional after probe',
      impact: 'Allow audience metrics only',
      receipt: 'Current read grant and passport',
      stop: 'Read degradation or scope change',
    },
  ];
  if (delivery)
    steps.push({
      effect: 'retry',
      condition: 'Only if absence is proven',
      impact: 'One isolated preview at a time',
      receipt: 'Deduplicated attempt and no-effect proof',
      stop: 'Existing object, uncertainty or exhausted budget',
    });
  steps.push(
    {
      effect: 'repair',
      condition: delivery ? 'Only for a matched object' : 'After route evidence',
      impact: delivery ? 'Observe the object without resubmission' : 'Request a service checkpoint',
      receipt: 'Restoration receipt',
      stop: 'Blocked route or unknown dependency',
    },
    {
      effect: 'verify',
      condition: 'After restoration',
      impact: 'Review without dispatch',
      receipt: 'Current gate review',
      stop: 'Any unmet mandatory check',
    },
  );
  return steps;
}
export function initialize(d: ChannelsFixtureDataset, ws: string): Desk {
  if (!d.workspaces.some((w) => w.id === ws)) throw Error('Unknown workspace');
  const s: Desk = {
    ws,
    now: utc(d.evaluationClockIso),
    mode: 'Command Center',
    selected: '',
    cell: null,
    node: '',
    work: '',
    filters: filters(),
    books: [],
    events: [],
    grants: [],
    reviews: [],
    passes: [],
    proposals: [],
    notice: '',
    blocked: false,
  };
  for (const kind of ['Delivery', 'Service', 'Coverage'] as const)
    s.books.push(
      lock({
        id: 'RB-' + kind,
        revision: 1,
        kind,
        window: 15,
        categories: [...categories],
        steps: procedure(kind === 'Delivery'),
      }),
    );
  const seeds =
    ws === demoWorkspace
      ? examples
      : ws === 'ws-medical-media'
        ? [
            [
              'MED-4517',
              'Clinical release permission drift',
              'capability-revoked',
              'CHN-MED-YT',
              'Permission drift',
              'publish',
              'Restricted',
              'Investigating',
              37,
              'Medical workspace review required.',
              'REL-MED-CT01-YT-r1',
            ] satisfies Seed,
          ]
        : [];
  const q = { s, d };
  const seeded = seeds.map((row) => enrich(q, base(ws, s.now, row), row));
  const originals = d.incidents
    .filter((x) => x.workspaceId !== ws || !seeded.some((y) => y.id === x.id))
    .map((x) => (x.workspaceId === ws ? enrich(q, x) : x));
  d.incidents = [...seeded, ...originals];
  s.selected = seeded[0]?.id ?? d.incidents.find((x) => x.workspaceId === ws)?.id ?? '';
  return s;
}
export function importEscalations(q: Ctx) {
  q.d.incidents = q.d.incidents.map((x) =>
    x.workspaceId === q.s.ws && !('phase' in x) ? enrich(q, x) : x,
  );
}
