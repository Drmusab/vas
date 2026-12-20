import { day, ref, type Desk } from './domain.ts';
import { calculateStrategicRevisionDiff } from './doctrine.ts';
import { duration } from './capacity.ts';
import {
  evaluateCapacityCompatibility,
  evaluateKnowledgeApplicability,
  resolveCapabilityRequirements,
  validateInterventionPlan,
  validateMeasurementContract,
  lastEvent,
  receiptsFor,
} from './intervention-rules.ts';
import type { GrowthInterventionPlan as Plan } from './intervention.ts';

export function calculateInterventionRevisionDiff(a: Plan, b: Plan) {
  return calculateStrategicRevisionDiff(a, b).filter(
    (x) =>
      ![
        'revision',
        'summary',
        'previous',
        'createdAt',
        'measurement › createdAt',
        'measurement › revision',
      ].includes(x.field),
  );
}
export function calculateInterventionDelta(s: Desk, p: Plan) {
  const series = p.family === 'PB-05',
    skills = resolveCapabilityRequirements(s, p);
  const cap = evaluateCapacityCompatibility(s, p),
    mc = validateMeasurementContract(s, p),
    plan = validateInterventionPlan(s, p),
    app = evaluateKnowledgeApplicability(s, p);
  const rows = [
    ['Content direction', 'Standalone lesson', p.scope],
    ['Format', 'Long-form lesson', 'Unchanged'],
    [
      'Promise',
      'General overview',
      p.steps.find((x) => x.id === 'S2')?.spec ?? 'Missing direction',
    ],
    [
      'Audience',
      'No guided next step',
      series ? 'One relevant continuation' : 'Show the promised example at the start',
    ],
    ['Series', 'Independent uploads', series ? 'Two related lessons' : 'Unchanged'],
    ['Distribution', 'Current cadence', 'Unchanged · no publication authority'],
    ['Effort', 'Existing allocation', duration(p.minutes) + ' against ' + duration(cap.budget)],
    [
      'Measurement',
      'General performance',
      p.measurement.metric + ' · ' + p.measurement.window + ' days',
    ],
    ['Economics', 'Current assumptions', 'Unchanged · no new spend'],
    [
      'Required capabilities',
      'Standard editorial review',
      skills
        .filter((x) => !x.optional)
        .map((x) => x.id)
        .join(', '),
    ],
  ];
  const paths = [
    {
      label: 'Bounded pilot',
      condition: 'Evidence, fit and capacity reviewed',
      active: mc.ok && cap.ok && app.ok && plan.ok,
      reference: p.knowledge,
      effort: duration(p.minutes),
      output: p.steps.find((x) => x.id === 'S3')?.output,
      approval: 'Exact plan approval',
      limit: 'Receiving teams still confirm feasibility.',
    },
    {
      label: 'Prepare measurement',
      condition: 'Missing baseline or protocol',
      active: !mc.ok,
      reference: ref(p.measurement),
      effort: 'No exposure',
      output: 'Protocol request',
      approval: 'Preparation permission',
      limit: mc.reason,
    },
    {
      label: 'Reduce scope',
      condition: 'Insufficient capacity',
      active: !cap.ok,
      reference: p.envelope,
      effort: duration(Math.max(0, cap.budget - cap.other)) + ' available',
      output: 'Smaller pilot draft',
      approval: 'Fresh review',
      limit: cap.reason,
    },
    {
      label: 'Review design',
      condition: 'Composition or doctrine conflict',
      active: !plan.ok,
      reference: p.doctrine,
      effort: 'Deployment blocked',
      output: 'Editorial revision',
      approval: 'Strategy review',
      limit: plan.reason,
    },
  ];
  return {
    rows,
    paths,
    assumption: p.mechanism,
    confounds:
      'Disclose concurrent topic, traffic source, placement and format changes. Analyze reviews comparability.',
  };
}

export function evaluateStopConditions(s: Desk, p: Plan) {
  const observations = receiptsFor(s, p)
    .filter((z) => z.operation === 'Deployment')
    .map((h) => lastEvent(s, h.id)?.action);
  const e = s.books.evaluations.find((z) => z.plan === ref(p));
  const pending = 'Evaluation pending',
    unknown = 'Insufficient evidence',
    na = 'Not applicable';
  const flag = (yes: boolean) => (yes ? 'Triggered' : 'Not triggered');
  const states: Record<string, string> = {
    Capacity: flag(!evaluateCapacityCompatibility(s, p).ok),
    Budget: unknown,
    Editorial: flag(!validateInterventionPlan(s, p).ok),
    'Viewer value': !e
      ? pending
      : e.guard === 'Unknown'
        ? unknown
        : e.guard === 'Not applicable'
          ? na
          : flag(e.guard === 'Violated'),
    Evidence: s.newConflict ? 'Triggered' : s.signal === 'Available' ? 'Not triggered' : unknown,
    Capability: flag(resolveCapabilityRequirements(s, p).some((z) => !z.optional && !z.ready)),
    Authorization: flag(
      s.books.denied ||
        s.books.withdrawn ||
        [
          s.permission,
          s.sharePermission,
          s.derivedPermission,
          s.allocation.rights,
          s.allocation.governance,
        ].some((z) => z !== 'Allowed'),
    ),
    'Data integrity':
      s.books.metricMissing || !validateMeasurementContract(s, p).baseline
        ? unknown
        : 'Not triggered',
    Dependency: !observations.length
      ? na
      : observations.includes('Failed')
        ? 'Triggered'
        : observations.includes('Outcome unknown')
          ? unknown
          : observations.every((x) => x === 'Completed')
            ? 'Not triggered'
            : pending,
    Deadline: flag(day(s) >= p.due),
    Sample: e ? (e.result.validity === 'inconclusive' ? unknown : 'Not triggered') : pending,
    'Side effects': observations.length ? unknown : na,
  };
  return p.stops.map((rule) => ({
    ...rule,
    state: states[rule.category] ?? unknown,
    scope: p.scope,
  }));
}

export function buildLearningFeedbackProposal(s: Desk, p: Plan) {
  const e = s.books.evaluations.find((z) => z.plan === ref(p));
  const note = s.books.followups.findLast(
    (z) =>
      z.plan === ref(p) &&
      z.evaluation !== 'Not evaluated' &&
      z.action !== 'Close' &&
      z.result === e?.result.id,
  );
  if (!e || !note) return null;
  return [
    ref(p),
    p.knowledge,
    p.scope,
    p.audience,
    e.context,
    e.result.id + '@' + e.result.revisionId,
    e.result.validity,
    e.guard,
    e.result.validityFindings.join(' '),
    'Observed strengths · ' + note.worked,
    'Failures or gaps · ' + note.failed,
    'Confounders · ' + note.confounders,
    'Limits · ' + [...e.result.limitations, p.measurement.limit, note.risks].join(' '),
    'Suggested revision · ' + note.notes,
    'Review next · ' + note.next,
    'Candidate only. Learning owns qualification and publication.',
  ].join('\n');
}
