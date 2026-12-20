import type { Scope, Version, GrowthPlaybook, Destination, Handoff } from './domain.ts';
import type { PilotFamily } from '../analyze/intervention-references.ts';
import type { ExperimentResult } from '../analyze/domain.ts';

export const families = [
  'Audience Fit Repair',
  'Demand Capture',
  'Promise Integrity',
  'Retention Recovery',
  'Loyalty Flywheel',
  'Search Discovery',
  'Evergreen Compounding',
  'Audience Expansion',
  'Series Continuity',
  'Community & Advocacy',
  'Monetization Conversion',
  'Channel Recovery',
];
export const familyId = (i: number) => 'PB-' + String(i + 1).padStart(2, '0');
export const tiers = ['L0', 'L1', 'L2', 'L3', 'L4'] as const;
export const tierNames = {
  L0: 'Investigate',
  L1: 'Micro intervention',
  L2: 'Pilot',
  L3: 'Replicate',
  L4: 'Scale',
};
export const stages = ['Composition', 'Preparation', 'Deployment'] as const;
export type Stage = (typeof stages)[number];
export type Owner =
  | Destination
  | 'Strategy'
  | 'Production Plan'
  | 'Creative Workflows'
  | 'Studio'
  | 'Analyze / Learning';
export const owners: Owner[] = [
  'Strategy',
  'Research Lab',
  'Series Studio',
  'Idea Lab',
  'Pre-Production',
  'Production Plan',
  'Analyze / Experiments',
  'AI System',
  'Creative Workflows',
  'Studio',
  'Channels / Distribution',
  'Calendar',
];
export const outputs = [
  'Finding',
  'Direction',
  'Series brief',
  'Packaging brief',
  'Protocol',
  'Production contract',
  'Evaluation',
  'Capability review',
  'Evidence request',
  'Learning candidate',
] as const;
export type InterventionStep = {
  id: string;
  intent: string;
  rationale: string;
  owner: Owner;
  output: (typeof outputs)[number];
  spec: string;
  required: string[];
  optional: string[];
  prerequisites: string[];
  context: string[];
  knowledge: string;
  condition: string;
  limit: string;
  receipt: string;
};
export type Measurement = Version & {
  objective: string;
  hypothesis: string;
  metric: string;
  secondary: string;
  guardrail: string;
  population: string;
  window: number;
  criterion: string;
  minimum: string;
  checkpoint: string;
  direction: 'Increase' | 'Maintain' | 'Decrease';
  owner: 'Analyze / Experiments';
  protocol: string;
  limit: string;
};
export type StopRule = {
  id: string;
  category: string;
  criterion: string;
  reference: string;
  window: string;
  severity: 'Review' | 'Critical';
  response: 'Pause' | 'Cancel request' | 'Review' | 'Adapt';
  owner: Owner;
};
export type GrowthInterventionPlan = Omit<
  GrowthPlaybook,
  'status' | 'required' | 'optional' | 'hours'
> & {
  family: PilotFamily;
  decision: string;
  commitment: string;
  envelope: string;
  thesis: string;
  opportunity: string;
  knowledge: string;
  cycle: string;
  mechanism: string;
  tier: (typeof tiers)[number];
  minutes: number;
  scope: string;
  adaptation: string;
  steps: InterventionStep[];
  human: string[];
  measurement: Measurement;
  stops: StopRule[];
  previous: string | null;
  summary: string;
  due: string;
  isSimulated: true;
};
export type ReviewStatus =
  | 'Draft'
  | 'Needs context'
  | 'Under review'
  | 'Approved'
  | 'Rejected'
  | 'Deferred'
  | 'Superseded'
  | 'Archived';
export type Review = Scope & {
  id: string;
  plan: string;
  decision: string;
  commitment: string;
  scope: string;
  status: ReviewStatus;
  reviewer: string;
  reason: string;
  at: string;
  expires: string;
  authorization: string;
  receipts: string[];
};
export type Receipt = Scope & {
  id: string;
  plan: string;
  requirement: string;
  owner: Owner;
  stage: Stage;
  mandatory: boolean;
  outcome: 'Pass' | 'Fail' | 'Unknown' | 'Pending' | 'Not applicable';
  reason: string;
  evidence: string[];
  at: string;
  expires: string;
  limit: string;
  isSimulated: true;
};
export type Proof = Scope & {
  id: string;
  plan: string;
  type: 'Baseline' | 'Applicability' | 'Capabilities' | 'Protocol' | 'Feasibility' | 'Substitute';
  at: string;
  expires: string;
  evidence: string;
  issuer: Owner;
};
export type Operation = 'Evidence' | 'Capability' | 'Protocol design' | 'Deployment' | 'Learning';
export type InterventionHandoff = Scope &
  Pick<
    Handoff,
    'id' | 'title' | 'sourceEntityRef' | 'payloadSummary' | 'createdAt' | 'requiresHumanReview'
  > & {
    step: string;
    decision: string;
    commitment: string;
    destination: Owner;
    operation: Operation;
    output: InterventionStep['output'];
    context: string[];
    prerequisites: string[];
    receipts: Receipt[];
    authority: string;
    expected: string;
    limit: string;
    isSimulated: true;
  };
export type Response =
  | 'Proposed'
  | 'Accepted'
  | 'Returned'
  | 'Rejected'
  | 'In progress'
  | 'Completed'
  | 'Failed'
  | 'Cancellation requested'
  | 'Cancellation accepted'
  | 'Cancellation rejected'
  | 'Cancelled'
  | 'Outcome unknown';
export type DeliveryEvent = {
  id: string;
  packet: string;
  action: Response;
  at: string;
  issuer: Owner;
  evidence: string;
};
export type Evaluation = {
  plan: string;
  result: ExperimentResult;
  guard: 'Compliant' | 'Violated' | 'Unknown' | 'Not applicable';
  context: string;
  consumption: string;
  at: string;
};
export const dispositions = [
  'Continue',
  'Revise',
  'Replicate',
  'Pause',
  'Stop',
  'Request evidence',
  'Propose escalation',
  'Close',
] as const;
export type FollowUp = {
  plan: string;
  worked: string;
  failed: string;
  confounders: string;
  outstanding: string[];
  result: string | null;
  action: (typeof dispositions)[number];
  notes: string;
  risks: string;
  resources: string;
  next: string;
  execution: string;
  evaluation: string;
  guard: string;
  at: string;
};
export type InterventionSession = {
  brief: boolean;
  selected: string;
  plans: GrowthInterventionPlan[];
  heads: Record<string, string>;
  undo: string[];
  redo: string[];
  history: Review[];
  proofs: Proof[];
  checks: Receipt[];
  packets: InterventionHandoff[];
  events: DeliveryEvent[];
  evaluations: Evaluation[];
  followups: FollowUp[];
  query: string;
  family: string;
  objective: string;
  filter: string;
  map: boolean;
  missing: string;
  updated: boolean;
  language: string;
  niche: string;
  denied: boolean;
  metricMissing: boolean;
  withdrawn: boolean;
};
export function newInterventions(): InterventionSession {
  return {
    brief: false,
    selected: '',
    plans: [],
    heads: {},
    undo: [],
    redo: [],
    history: [],
    proofs: [],
    checks: [],
    packets: [],
    events: [],
    evaluations: [],
    followups: [],
    query: '',
    family: 'All',
    objective: 'All',
    filter: 'All',
    map: false,
    missing: '',
    updated: false,
    language: 'English',
    niche: 'technical education',
    denied: false,
    metricMissing: false,
    withdrawn: false,
  };
}
