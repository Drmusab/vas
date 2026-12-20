import type {
  Destination,
  FinancialScenario,
  Scope,
  StrategicObjective,
  Version,
  Handoff,
  Policy,
  DecisionStatus,
} from './domain.ts';
import type { HardGateOutcome } from '../analyze/opportunities-v16-domain.ts';
import type { ExperimentResult } from '../analyze/domain.ts';

export const levels = ['Explore', 'Validate', 'Commit', 'Defer'] as const;
export type GrowthCommitmentLevel = (typeof levels)[number];
export const levers = [
  'Audience–Content Fit',
  'Content Value & Demand',
  'Title & Thumbnail Promise',
  'Retention & Satisfaction',
  'Returning Audience',
  'Search Intent & Metadata',
  'Tags Hygiene',
  'Monetization',
] as const;
export type GrowthLever = (typeof levers)[number];
export type GrowthThesis = Version & {
  doctrine: string;
  title: string;
  rationale: string;
  audience: string;
  need: string;
  value: string;
  mechanism: string;
  objectives: string[];
  pillars: string[];
  opportunities: string[];
  hypotheses: string[];
  primary: GrowthLever;
  secondary: GrowthLever[];
  support: string[];
  counter: string[];
  assumptions: string;
  falsification: string;
  cost: string;
  criteria: string;
  reviewDue: string;
  requested: GrowthCommitmentLevel;
  archived: boolean;
  isSimulated: true;
};
export type Cycle = Scope & { pool: string; cycle: string };
export type StrategicCapacityEnvelope = Version &
  Cycle & {
    availableMinutes: number;
    minimumReserveMinutes: number;
    maximumConcurrent: number | null;
    sourceRef: string | null;
    sourceKind: 'Mock source' | 'Scenario assumption';
    existingRefs: string[];
    observedAt: string;
    expiresAt: string;
    limitations: string;
    isSimulated: true;
  };
export type OpportunitySubAllocation = {
  id: string;
  opportunity: string;
  minutes: number;
  requested: GrowthCommitmentLevel;
};
export type AllocationSlice = {
  id: string;
  thesis: string;
  minutes: number;
  children: OpportunitySubAllocation[];
};
export type StrategicAllocationPlan = Version &
  Cycle & {
    doctrine: string;
    envelope: string;
    slices: AllocationSlice[];
    reserveMinutes: number;
    previous: string | null;
    decision: string | null;
    status: 'Draft' | 'Under Review' | 'Approved';
    summary: string;
    isSimulated: true;
  };
export type GateStatus = Exclude<HardGateOutcome, 'not-evaluated'>;
export type StrategicGateEvaluation = Cycle & {
  id: string;
  subject: string;
  name: string;
  owner: string;
  requirement: string;
  status: GateStatus;
  mandatory: boolean;
  applies: GrowthCommitmentLevel[];
  reason: string;
  evidence: string[];
  at: string;
  validUntil: string;
  isSimulated: true;
};
export type OpportunityRelationship = Cycle & {
  source: string;
  target: string;
  kind: 'Complementary' | 'Competing' | 'Prerequisite' | 'Substitute' | 'Audience conflict';
  direction: 'Directed' | 'Both';
  status: 'Supported' | 'Unverified' | 'Contradicted';
  evidence: string[];
  reason: string;
  limit: string;
};
export type AllocationDraft = {
  plan: StrategicAllocationPlan;
  theses: GrowthThesis[];
  envelope: StrategicCapacityEnvelope | null;
};
export type ProposalStatus =
  | 'Draft'
  | 'Ready for Review'
  | 'Submitted'
  | 'Approved'
  | 'Returned'
  | 'Rejected'
  | 'Deferred'
  | 'Superseded';
export type GrowthCommitmentProposal = Cycle &
  Version & {
    thesis: string;
    opportunity: string;
    opportunities: string[];
    plan: string;
    envelope: string;
    slice: string;
    requested: GrowthCommitmentLevel;
    currentMinutes: number;
    proposedTotalMinutes: number;
    netMinutes: number;
    planChangeMinutes: number;
    displaced: string[];
    alternatives: string[];
    assumptions: string;
    falsification: string;
    gateEvaluations: StrategicGateEvaluation[];
    support: string[];
    counter: string[];
    cost: string;
    criteria: string;
    required: string[];
    optional: string[];
    skillRevision: string;
    reviewDue: string;
    receiving: 'Growth Playbooks' | 'Research Lab' | 'Growth Command Center';
    execution: Destination | null;
    release: boolean;
    status: ProposalStatus;
    decision: string | null;
    scenario: string;
    isSimulated: true;
    supersedes: string | null;
  };
export type AllocationDecision = Version &
  Cycle & {
    proposal: string;
    doctrine: string;
    objective: StrategicObjective;
    status: DecisionStatus;
    reason: string;
    reviewer: string;
    approvedAt: string | null;
    scenario: FinancialScenario;
    gates: StrategicGateEvaluation[];
  };
export type CommitmentHandoff = Pick<
  Handoff,
  | 'id'
  | 'title'
  | 'sourceEntityRef'
  | 'authority'
  | 'constraints'
  | 'criteria'
  | 'requiresHumanReview'
  | 'createdAt'
  | 'deliverables'
  | 'objective'
  | 'payloadSummary'
> &
  Cycle & {
    proposal: string;
    plan: string;
    thesis: string;
    opportunities: string[];
    minutes: number;
    capabilities: string[];
    receiver: GrowthCommitmentProposal['receiving'];
    execution: Destination | null;
    envelope: string;
  };
export type AllocationSession = {
  thesis: string;
  opportunity: string;
  alt: string;
  inspector: boolean;
  filter: string;
  search: string;
  sort: 'Thesis' | 'Hours' | 'Level';
  view: 'Allocation' | 'Evidence';
  revisions: AllocationDraft[];
  approved: StrategicAllocationPlan[];
  proposals: GrowthCommitmentProposal[];
  selectedProposal: string;
  handoffs: CommitmentHandoff[];
  outcomes: { decision: string; result: ExperimentResult }[];
  relations: OpportunityRelationship[];
  rights: Policy;
  production: Policy;
  governance: Policy;
  missingEnvelope: boolean;
  withdrawn: string;
  completed: string[];
  concentration: number;
  change: number;
  revision: number;
  comparison: string;
  counter: number;
};
export const inCycle = (a: Cycle, b: Cycle) =>
  a.workspaceId === b.workspaceId &&
  a.channelRef === b.channelRef &&
  a.pool === b.pool &&
  a.cycle === b.cycle;
export const period = 'Dec 2026';
export const pool = 'POOL-EDU-01';
export const cycleScope = {
  workspaceId: 'ws-ai-learning-demo',
  channelRef: 'CHN-YT-MAIN',
  pool,
  cycle: period,
};
