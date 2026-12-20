import type { Scope, Version, Handoff } from './domain.ts';
import type { Boundary, RevenueComponent, CostComponent } from '../shared/economics/validation.ts';
import type { Money } from '../shared/economics/money.ts';

export const kinds = [
  'Platform',
  'Memberships',
  'Sponsorships',
  'Digital products',
  'Affiliate',
  'Services',
  'Education',
  'Licensing',
  'Merchandise',
  'Newsletter',
] as const;
export type Kind = (typeof kinds)[number];
export const lifecycle = ['Candidate', 'Validating', 'Approved', 'Operating', 'Retired'] as const;
export type RevenueModel = Version & {
  title: string;
  type: Kind;
  lifecycle: (typeof lifecycle)[number];
  coverage: string[];
  deductions: string[];
  recurrence: string;
  need: string;
  free: string;
  gap: string;
  fulfillment: string;
  constraint: string;
  alternative: string;
  audience: string;
  objective: string;
  policy: string;
  eligibility: string;
  evidence: string;
  value: string;
  included: boolean;
};
export type EconomicAssumption = Version &
  Boundary & {
    title: string;
    source: string;
    origin: 'observed' | 'provider-estimate' | 'user-assumption' | 'model-estimate' | 'unknown';
    classification: RevenueComponent['classification'];
    availability: 'available' | 'missing' | 'stale' | 'restricted' | 'unverified';
    observedAt: string;
    validUntil: string;
    limitations: string;
    unit: string;
    value: number | null;
    price: Money | null;
    model: string | null;
    kind: string;
    coverage: string[];
    variable: boolean;
  };
export type FinancialScenario = Version &
  Boundary & {
    title: string;
    kind: 'Base' | 'Conservative' | 'Expansion' | 'Custom';
    models: RevenueModel[];
    inputs: EconomicAssumption[];
    isForecast: false;
    summary: string;
    parent: string | null;
  };
export type CommercialProposal = Version & {
  proofRef: string;
  capacityRef: string;
  registryRef: string;
  title: string;
  offer: string;
  rationale: string;
  intent: 'Investigation' | 'Commercial pilot';
  scenario: string;
  assumptions: string[];
  model: string;
  objective: string;
  policy: string;
  setup: Money;
  monthly: Money;
  months: number;
  cap: Money;
  loss: Money;
  hours: number;
  ongoing: number;
  days: number;
  criteria: string;
  stop: string;
  trust: string;
  alternative: string;
  risk: string;
  capabilities: string[];
  previous: string | null;
};
export type EconomicDecision = Version & {
  proposalRef: string;
  scenarioRef: string;
  status: 'Approved' | 'Deferred' | 'Rejected';
  reason: string;
  reviewer: string;
  approvedAt: string | null;
  authority: string;
  proofs: string[];
};
export type Request = Pick<
  Handoff,
  | 'workspaceId'
  | 'channelRef'
  | 'id'
  | 'sourceEntityRef'
  | 'title'
  | 'payloadSummary'
  | 'createdAt'
  | 'authority'
  | 'requiresHumanReview'
> & { target: string; scenario: string; assumptions: string[]; status: 'Proposed' };
export type ReviewReceipt = { proposal: string; scenario: string; proofs: string[]; stamp: string };
export type Economy = {
  episode: boolean;
  collapsed: boolean;
  selected: string;
  model: string;
  focus: string;
  query: string;
  filter: string;
  sort: string;
  snapshots: FinancialScenario[];
  undo: string[];
  redo: string[];
  proposals: CommercialProposal[];
  submissions: ReviewReceipt[];
  requests: Request[];
  superseded: string[];
  proof: 'Open gaps' | 'Reviewed sample' | 'Restricted' | 'Stale';
  review: string;
};
export type Portfolio = { income: RevenueComponent[]; costs: CostComponent[]; warnings: string[] };
export const controls = {
  workspaceId: 'ws-ai-learning-demo',
  channelRef: 'CHN-YT-MAIN',
} satisfies Scope;
