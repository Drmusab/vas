import {
  learningSamples,
  pilotMetric,
  type PilotFamily,
} from '../analyze/intervention-references.ts';
import { cycleScope, type CommitmentHandoff } from './allocation.ts';
import { authorized, evaluateSunsetConditions, reviewed } from './allocation-rules.ts';
import { ref, same, version, type Desk } from './domain.ts';
import { registryVersion } from './assessment.ts';
import type {
  GrowthInterventionPlan as Plan,
  InterventionStep as Step,
  StopRule,
} from './intervention.ts';

type Mandate = Pick<
  CommitmentHandoff,
  | 'workspaceId'
  | 'channelRef'
  | 'sourceEntityRef'
  | 'proposal'
  | 'thesis'
  | 'cycle'
  | 'minutes'
  | 'envelope'
  | 'authority'
  | 'plan'
> & {
  family: PilotFamily;
  objective: string;
  opportunity: string;
  doctrine: string;
  due: string;
  issue: string;
  example: boolean;
};
// Read-only sample approvals from a separate illustrative cycle. These never enter the allocation ledger.
function example(family: PilotFamily): Mandate {
  const path = family === 'PB-05';
  return {
    ...cycleScope,
    family,
    sourceEntityRef: path ? 'GD-024 v1' : 'GD-025 v1',
    objective: path ? 'OBJ-1 v1' : 'OBJ-3 v1',
    proposal: path ? 'DEMO-GC-14 v1' : 'DEMO-GC-15 v1',
    thesis: path ? 'TH-004 v1' : 'TH-009 v1',
    opportunity: path ? 'OPP-021@r1' : 'OPP-054@r1',
    doctrine: 'DOC v1',
    cycle: '30-day sample',
    minutes: path ? 720 : 360,
    envelope: path ? 'DEMO-CAP-14 v1' : 'DEMO-CAP-15 v1',
    authority: 'Demo editor · approved pilot only',
    plan: 'DEMO-ALLOC v1',
    due: '2027-01-12',
    issue: '',
    example: true,
  };
}
export function mandates(s: Desk) {
  if (!same(s, cycleScope)) return [];
  const rows: Mandate[] = [];
  for (const h of s.allocation.handoffs) {
    const c = authorized(s).find((z) => ref(z) === h.proposal),
      r = reviewed(s, h.sourceEntityRef);
    if (
      !same(h, s) ||
      !c ||
      !r ||
      !('proposal' in r) ||
      r.proposal !== h.proposal ||
      c.decision !== ref(r) ||
      h.receiver !== 'Growth Playbooks' ||
      h.minutes !== c.proposedTotalMinutes ||
      h.thesis !== c.thesis ||
      h.envelope !== c.envelope
    )
      continue;
    const family =
      c.opportunity === 'OPP-021@r1' ? 'PB-05' : c.opportunity === 'OPP-054@r1' ? 'PB-03' : null;
    if (!family) continue;
    const v = evaluateSunsetConditions(s, c);
    rows.push({
      ...h,
      family,
      opportunity: c.opportunity,
      objective: ref(r.objective),
      doctrine: r.doctrine,
      due: c.reviewDue,
      issue: v.ok ? '' : v.reason,
      example: false,
    });
  }
  return [...rows, example('PB-05'), example('PB-03')];
}
export const mandate = (s: Desk, p: Plan) => mandates(s).find((x) => x.proposal === p.commitment);
export const applied = (s: Desk, p: Plan) =>
  learningSamples(s).find((k) => k.family === p.family && k.knowledge.id === p.knowledge);
export const skill = {
  goal: 'channel-goal-scorecard-skill',
  position: 'channel-positioning-uvp-skill',
  pillars: 'content-pillars-skill',
  decision: 'content-decision-skill',
  series: 'series-universe-skill',
  packaging: 'title-thumbnail-promise-skill',
  experiment: 'creator-experimentation-learning-loop-skill',
  seo: 'youtube-seo-metadata-skill',
};
export function stopRules(m: Mandate): StopRule[] {
  const rules: [string, string, string, StopRule['response'], StopRule['owner']][] = [
    [
      'Capacity',
      'Effort exceeds ' + m.minutes + ' minutes',
      m.envelope,
      'Adapt',
      'Production Plan',
    ],
    ['Budget', 'Costs exceed the reviewed cash limit', 'Cost receipt', 'Pause', 'Strategy'],
    [
      'Editorial',
      'A promised outcome is absent or unsupported',
      m.doctrine,
      'Cancel request',
      'Pre-Production',
    ],
    [
      'Viewer value',
      'The reviewed sample shows poorer comprehension',
      'Audience review',
      'Pause',
      'Analyze / Experiments',
    ],
    ['Evidence', 'The source finding is contradicted', m.opportunity, 'Review', 'Research Lab'],
    [
      'Capability',
      'A required output lacks an eligible owner',
      registryVersion,
      'Adapt',
      'AI System',
    ],
    ['Authorization', 'Scope or permission is withdrawn', m.sourceEntityRef, 'Pause', 'AI System'],
    [
      'Data integrity',
      'Measurement denominator or population changes',
      'Baseline receipt',
      'Review',
      'Analyze / Experiments',
    ],
    ['Dependency', 'A required deliverable fails', 'Delivery receipt', 'Pause', 'Production Plan'],
    ['Deadline', 'Review is due by ' + m.due, m.proposal, 'Review', 'Strategy'],
    [
      'Sample',
      'The checkpoint lacks sufficient comparable evidence',
      'Protocol receipt',
      'Review',
      'Analyze / Experiments',
    ],
    [
      'Side effects',
      'Unexpected public exposure or privacy impact',
      'Owner report',
      'Cancel request',
      'Channels / Distribution',
    ],
  ];
  return rules.map(([category, criterion, reference, response, owner], i) => ({
    id: 'STOP-' + (i + 1),
    category,
    criterion,
    reference,
    response,
    owner,
    severity: response === 'Review' ? 'Review' : 'Critical',
    window: 'Before exposure and at checkpoint',
  }));
}
export function compose(s: Desk, m: Mandate, id: string) {
  const path = m.family === 'PB-05',
    k = learningSamples(s).find(
      (z) => z.family === m.family && z.knowledge.revisionNumber === (s.books.updated ? 2 : 1),
    ),
    goal = s.objectives.find((z) => ref(z) === m.objective),
    metric = pilotMetric(s, m.family)?.metric;
  if (!goal || !k || !metric) throw Error('Missing scoped source');
  const condition = k.knowledge.contextRequirements[0],
    knowledge = k.knowledge.id,
    hypothesis = 'H-' + id + ' v1';
  const scope = path
    ? 'One next step between two comparable lessons'
    : 'One title and opening on a single original lesson';
  const mechanism = path
    ? 'A connected path may make the next lesson easier to find.'
    : 'Matching the title to a demonstrated example may protect viewer trust.';
  function step(
    n: number,
    intent: string,
    owner: Step['owner'],
    output: Step['output'],
    spec: string,
    required: string[],
    prerequisites: string[],
    optional: string[] = [],
  ): Step {
    return {
      id: 'S' + n,
      intent,
      owner,
      output,
      spec,
      required,
      prerequisites,
      optional,
      rationale: mechanism,
      context: [m.opportunity, m.objective],
      knowledge,
      condition,
      limit: scope,
      receipt: owner + ' · reviewed ' + output.toLowerCase(),
    };
  }
  const steps = [
    step(
      1,
      path ? 'Diagnose audience continuity' : 'Audit the current promise',
      'Analyze / Experiments',
      'Finding',
      path
        ? 'Identify where viewers lose the next step.'
        : 'List each claim and its supporting timecode.',
      [skill.goal],
      [],
    ),
    step(
      2,
      path ? 'Define recurring content promise' : 'Define an accurate viewer promise',
      'Strategy',
      'Direction',
      path ? 'Describe the value of the next example.' : 'Define what the viewer can verify.',
      [skill.position, skill.pillars],
      ['S1'],
    ),
    step(
      3,
      path ? 'Design connected series path' : 'Align packaging and opening',
      path ? 'Series Studio' : 'Pre-Production',
      path ? 'Series brief' : 'Packaging brief',
      path
        ? 'Map two lessons and one transition.'
        : 'Pair a precise title with an opening demonstration.',
      [path ? skill.series : skill.packaging],
      ['S2'],
      [skill.seo],
    ),
    step(
      4,
      'Prepare measurement contract',
      'Analyze / Experiments',
      'Protocol',
      'Review the baseline, sample and guardrails.',
      [skill.goal],
      ['S1'],
    ),
    step(
      5,
      'Define production requirements',
      'Production Plan',
      'Production contract',
      'Confirm rights, effort and the deliverable boundary.',
      [skill.decision],
      ['S3', 'S4'],
    ),
    step(
      6,
      'Review outcomes and limitations',
      'Analyze / Experiments',
      'Evaluation',
      'Report findings and unresolved explanations.',
      [skill.experiment],
      ['S5'],
    ),
  ];
  const criterion = path
    ? 'Compare eligible follow-up rates without reducing lesson clarity.'
    : 'Confirm each title promise is demonstrated without overstating the evidence.';
  const p: Plan = {
    ...version(s, id, s.now),
    family: m.family,
    decision: m.sourceEntityRef,
    objective: m.objective,
    doctrine: m.doctrine,
    hypothesis,
    commitment: m.proposal,
    thesis: m.thesis,
    opportunity: m.opportunity,
    knowledge,
    cycle: m.cycle,
    envelope: m.envelope,
    scope,
    mechanism,
    steps,
    tier: 'L2',
    minutes: m.minutes,
    adaptation: '',
    human: [],
    skillRevision: registryVersion,
    audience: goal.audience,
    sponsor: 'None',
    packaging: 'Accurate',
    captions: true,
    original: true,
    sources: true,
    plan: {
      Title: path ? 'Audience Loyalty Sprint' : 'Promise Integrity',
      Intervention: scope,
      Actions: steps.map((x) => x.intent).join(' · '),
      Owners: [...new Set(steps.map((z) => z.owner))].join(', '),
      Deliverables: steps.map((z) => z.output).join(', '),
      Prerequisites: 'Review the baseline and local context.',
      Risks: path
        ? 'A second link could distract from the current lesson.'
        : 'Simplifying the promise could omit a key caveat.',
      'Stop conditions': 'Pause if a claim is unsupported.',
      Evaluation: criterion,
      'Budget reference': m.envelope,
    },
    measurement: {
      ...version(s, 'MC-' + id, s.now),
      objective: m.objective,
      hypothesis,
      metric: metric.id + '@' + metric.version,
      secondary: path ? 'Returning viewers · unknown' : 'Audience retention · unknown',
      guardrail: 'No drop in reviewer-assessed clarity or accuracy',
      population: metric.eligiblePopulation,
      window: 28,
      criterion,
      minimum: 'Comparable reviewed cohort and verified denominator',
      checkpoint: 'Review before exposure and after the complete observation window.',
      direction: 'Increase',
      owner: 'Analyze / Experiments',
      protocol: 'EXP-' + id + ' v1',
      limit: metric.comparabilityLimitations[0],
    },
    stops: stopRules(m),
    previous: null,
    summary: 'Initial pilot draft',
    due: m.due,
    isSimulated: true,
  };
  return p;
}
