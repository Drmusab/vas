import type { InterventionSession } from './intervention.ts';
import type { Economy, EconomicDecision } from './commercial.ts';
import type { AllocationDecision, AllocationDraft, AllocationSession } from './allocation.ts';
import type { RevisionRef, ExperimentResult } from '../analyze/domain.ts';
import type { CrossModuleHandoffPreview, ChannelsFixtureDataset } from '../channels/domain.ts';
import { freeze } from '../script/models.ts';
import { canonical } from '../channels/publishing/contract.ts';

export const modes = [
  'Growth Command Center',
  'Growth Opportunities',
  'Growth Playbooks',
  'Monetization & Economics',
] as const;
export const dimensions = [
  'Audience–Content Fit',
  'Content Value & Demand',
  'Title & Thumbnail Promise',
  'Retention & Satisfaction',
  'Returning Audience & Loyalty',
  'Search Intent & Metadata',
  'Monetization & Unit Economics',
] as const;
export type Mode = (typeof modes)[number];
export type Dimension = (typeof dimensions)[number];
export const loyalty = dimensions[4];
export const labels = ['Conservative', 'Base', 'Optimistic'] as const;
export type Label = (typeof labels)[number];
export const preferences = [
  'Loyalty first',
  'Reach first',
  'Profitability first',
  'Balanced sustainability',
] as const;
export const availability = [
  'Available',
  'Partial',
  'Unverified',
  'Restricted',
  'Stale',
  'Missing',
] as const;
export type Availability = (typeof availability)[number];
export type Policy = 'Allowed' | 'Denied' | 'Unknown';
export type Scope = { workspaceId: string; channelRef: string };
export type Version = Scope & { id: string; revision: number; createdAt: string };
export const ref = (r: Version) => r.id + ' v' + r.revision;
export const same = (a: Scope, b: Scope) =>
  a.workspaceId === b.workspaceId && a.channelRef === b.channelRef;
export const clone = <T>(v: T): T => JSON.parse(canonical(v));
export const lock = <T>(v: T): T => freeze(clone(v));
export const version = (s: Scope, id: string, time: string, revision = 1): Version => ({
  workspaceId: s.workspaceId,
  channelRef: s.channelRef,
  id,
  revision,
  createdAt: time,
});
export type Fields<K extends readonly string[]> = Record<K[number], string>;
export const identityKeys = [
  'Mission',
  'Editorial thesis',
  'Core promise',
  'Brand beliefs',
  'Stands for',
  'Will not do',
  'Creative identity',
  'Long-term direction',
  'Quality commitments',
  'Editorial constraints',
] as const;
export const audienceKeys = [
  'Name',
  'Need',
  'Knowledge',
  'Motivation',
  'Pain point',
  'Transformation',
  'Expectations',
  'Market',
] as const;
export const valueKeys = [
  'Intended audience',
  'Problem',
  'Core benefit',
  'Approach',
  'Difference',
  'Trust',
  'Evidence',
  'Limitations',
] as const;
export const guardKeys = [
  'Tone',
  'Narrative style',
  'Production principles',
  'Accuracy',
  'Evidence standards',
  'Anti-clickbait',
  'Originality',
  'Accessibility',
  'Quality bar',
] as const;
export const pillarKinds = ['Core', 'Supporting', 'Signature', 'Experimental'] as const;
export const pillarKeys = [
  'Name',
  'Purpose',
  'Audience value',
  'Formats',
  'Boundaries',
  'Evidence',
] as const;
export type Pillar = Fields<typeof pillarKeys> & {
  id: string;
  kind: (typeof pillarKinds)[number];
  priority: number;
  active: boolean;
  objectives: string[];
};
export type Claim = {
  label: string;
  text: string;
  basis: 'Intended' | 'Evidence-supported' | 'Unverified' | 'Contradicted';
  source: string;
};
export type DecisionStatus =
  'Proposed' | 'Under Review' | 'Approved' | 'Rejected' | 'Deferred' | 'Superseded';
export type ChannelDoctrine = Version & {
  identity: Fields<typeof identityKeys>;
  audiences: Fields<typeof audienceKeys>[];
  value: Fields<typeof valueKeys>;
  claims: Claim[];
  pillars: Pillar[];
  guards: Fields<typeof guardKeys>;
  hard: (typeof guardKeys)[number][];
  status: DecisionStatus;
  approvedBy: string | null;
  approvedAt: string | null;
};
export type StrategicObjective = Version & {
  title: string;
  outcome: string;
  audience: string;
  pillar: string;
  horizon: 'Short' | 'Medium' | 'Long';
  dimension: Dimension;
  baseline: string;
  criterion: string;
  target: number | null;
  unit: string;
  owner: string;
  due: string;
  constraint: string;
  priority: 'High' | 'Medium' | 'Low';
  doctrine: string;
  status: DecisionStatus;
};
export type Evidence = Scope & {
  source: RevisionRef;
  owner: string;
  kind: string;
  dimension: Dimension;
  window: number;
  observed: string;
  observation: string;
  metric: string;
  unit: string;
  population: string;
  platform: string;
  status: Availability;
  relation: 'Supports' | 'Contradicts' | 'Context';
  policy: string;
  derive: Policy;
  share: Policy;
  retainUntil: string;
  limit: string;
};
export type Assessment = {
  dimension: Dimension;
  objective: string;
  condition: 'Adequate' | 'Constrained' | 'Unknown' | 'Not applicable';
  status: Availability;
  definition: string;
  observation: string;
  baseline: string;
  alternatives: string;
  next: string;
  limit: string;
  refs: Evidence[];
  at: string;
};
export const reasoningKeys = [
  'Primary hypothesis',
  'Competing explanations',
  'Missing information',
  'Confounders',
  'Expected mechanism',
  'Proposed intervention',
  'Evaluation criteria',
] as const;
export type GrowthHypothesis = Version & {
  objective: string;
  doctrine: string;
  dimension: Dimension;
  observation: string;
  reasoning: Fields<typeof reasoningKeys>;
  evidence: Evidence[];
  status: 'Draft' | 'Under Review' | 'Ready to test' | 'Rejected';
};
export const planKeys = [
  'Title',
  'Intervention',
  'Actions',
  'Owners',
  'Deliverables',
  'Prerequisites',
  'Risks',
  'Stop conditions',
  'Evaluation',
  'Budget reference',
] as const;
export type GrowthPlaybook = Version & {
  objective: string;
  hypothesis: string;
  doctrine: string;
  plan: Fields<typeof planKeys>;
  required: string;
  optional: string;
  skillRevision: string;
  hours: number | null;
  status: DecisionStatus;
  packaging: 'Accurate' | 'Exaggerated';
  sponsor: 'None' | 'Disclosed' | 'Hidden';
  audience: string;
  captions: boolean;
  original: boolean;
  sources: boolean;
};
export const cashKeys = [
  'Editing',
  'Research',
  'Assets',
  'AI and tools',
  'Contractors',
  'Distribution',
  'Other cash',
] as const;
export const incomeKeys = ['Sponsorship', 'Affiliate', 'Membership', 'Product'] as const;
export type Amount = number | null;
export type FinancialScenario = Version & {
  label: Label;
  period: string;
  platform: string;
  currency: string;
  views: Amount;
  rpm: Amount;
  definition: 'Eligible views' | 'Impressions';
  rpmBasis: 'Eligible views' | 'Ad plays';
  included: (typeof incomeKeys)[number][];
  income: Record<(typeof incomeKeys)[number], Amount>;
  costs: Record<(typeof cashKeys)[number], Amount>;
  hours: Amount;
  timeValue: Amount;
  overhead: Amount;
  overlap: boolean;
  fixed: boolean;
  provenance: string;
  limitations: string;
  reach: string;
  loyalty: string;
  value: string;
  editorial: string;
  sustainability: string;
  isForecast: false;
};
export const decisionKeys = [
  'Alternative',
  'Accepted assumptions',
  'Trade-offs',
  'Rationale',
  'Risk notes',
  'Expected direction',
] as const;
export type Plan = {
  hypothesis: GrowthHypothesis;
  playbook: GrowthPlaybook;
  decision: Fields<typeof decisionKeys>;
  scenario: Label;
  priority: (typeof preferences)[number];
  acknowledged: boolean;
  reviewDate: string;
  status: DecisionStatus;
  supersedes: string | null;
};
export type StrategicDecision = InterventionDecision | AllocationDecision | EconomicDecision;
export type InterventionDecision = Version & {
  plan: Plan;
  doctrine: string;
  objective: StrategicObjective;
  scenario: FinancialScenario;
  evidence: Evidence[];
  status: DecisionStatus;
  reviewer: string;
  reason: string;
  approvedAt: string | null;
};
export const destinations = {
  'Series Studio': '/series-studio/builder',
  'Analyze / Experiments': '/analyze/experiments',
  'Idea Lab': '/pre-production/ideas?view=board',
  'Research Lab': '/pre-production/research/sources-evidence',
  'Pre-Production': '/pre-production/production-plan/blueprint',
  'Channels / Distribution': '/channels/distribution',
  Calendar: '/calendar',
  'AI System': '/ai-system/command-center',
} as const;
export type Destination = keyof typeof destinations;
export const handoffStates = [
  'Draft',
  'Under Review',
  'Ready',
  'Simulated Handoff',
  'Accepted',
  'Returned',
] as const;
export type Handoff = Scope &
  Pick<
    CrossModuleHandoffPreview,
    | 'id'
    | 'sourceEntityRef'
    | 'destinationHref'
    | 'requiresHumanReview'
    | 'createdAt'
    | 'title'
    | 'payloadSummary'
  > & {
    target: Destination;
    stage: (typeof handoffStates)[number];
    objective: string;
    deliverables: string;
    constraints: string;
    authority: string;
    criteria: string;
    evidence: RevisionRef[];
    experiment: null | {
      hypothesis: string;
      intervention: string;
      metric: string;
      baseline: string;
      population: string;
      direction: string;
      confounders: string;
      stop: string;
      required: string;
    };
  };
export type Outcome = Scope & {
  decision: string;
  packet: string;
  result: ExperimentResult;
  summary: string;
  learning: RevisionRef | null;
};
export const responses = [
  'Continue',
  'Revise',
  'Stop',
  'Await more evidence',
  'Supersede',
  'Request another experiment',
] as const;
export type Draft = {
  allocation: AllocationDraft;
  doc: ChannelDoctrine | null;
  objective: StrategicObjective | null;
  plan: Plan | null;
  scenarios: FinancialScenario[];
  metadata: { intent: string; title: string; description: string; tags: string };
};
export type Event = Scope & {
  at: string;
  kind: string;
  target: string;
  reason: string;
  refs: string[];
};
export type Desk = Scope & {
  economy: Economy;
  books: InterventionSession;
  allocation: AllocationSession;
  now: string;
  mode: Mode;
  selected: string;
  dimension: Dimension;
  window: number;
  loaded: boolean;
  signal: Availability;
  derivedPermission: Policy;
  sharePermission: Policy;
  newConflict: boolean;
  capacity: number;
  budget: number;
  permission: Policy;
  skillState: 'Ready' | 'Missing' | 'Outdated' | 'No budget';
  optionalFailed: boolean;
  history: ChannelDoctrine[];
  objectives: StrategicObjective[];
  draft: Draft;
  undo: Draft[];
  redo: Draft[];
  decisions: StrategicDecision[];
  retired: string[];
  rejected: GrowthHypothesis[];
  packets: Handoff[];
  outcomes: Outcome[];
  log: Event[];
  notice: string;
  blocked: boolean;
  activeDecision: string;
  activePacket: string;
  sequence: number;
  focusScenario: Label;
};
export type Context = { s: Desk; d: ChannelsFixtureDataset };
export type Result = { ok: boolean; reason: string; issues: string[] };
export const result = (issues: string[], success = 'Ready'): Result => ({
  ok: !issues.length,
  reason: issues.join(' · ') || success,
  issues,
});
export const deny = (reason: string) => result([reason]);
export const yes = (reason: string) => result([], reason);
export function report(s: Desk, r: Result) {
  s.notice = r.reason;
  s.blocked = !r.ok;
  return r;
}
export const interventions = (s: Desk) =>
  s.decisions.filter((r): r is InterventionDecision => 'plan' in r);
export const doctrine = (s: Desk) => s.history.at(-1)!;
export const objective = (s: Desk) => s.objectives.findLast((o) => o.id === s.selected)!;
export const activeObjectives = (s: Desk) =>
  s.objectives.filter((o) => s.objectives.findLast((z) => z.id === o.id) === o);
export const day = (s: Desk) => s.now.slice(0, 10);
export function addEvent(
  s: Desk,
  kind: string,
  target: string,
  reason: string,
  refs: string[] = [],
) {
  s.log.push(
    lock({
      workspaceId: s.workspaceId,
      channelRef: s.channelRef,
      at: s.now,
      kind,
      target,
      reason,
      refs,
    }),
  );
}
export function edit(s: Desk, update: (draft: Draft) => void) {
  const before = lock(s.draft);
  update(s.draft);
  if (canonical(before) === canonical(s.draft)) return;
  if (s.draft.doc && canonical(s.draft.doc) !== canonical(before.doc))
    s.draft.doc.status = 'Proposed';
  if (s.draft.plan && canonical(s.draft.plan) !== canonical(before.plan)) {
    s.draft.plan.status = 'Proposed';
    s.draft.plan.playbook.status = 'Proposed';
    if (
      before.plan &&
      canonical(s.draft.plan.hypothesis.reasoning) !== canonical(before.plan.hypothesis.reasoning)
    )
      s.draft.plan.hypothesis.status = 'Draft';
  }
  s.undo = [...s.undo.slice(-49), before];
  s.redo = [];
  s.notice = '';
}
export function undo(s: Desk, redo = false) {
  const prior = (redo ? s.redo : s.undo).pop();
  if (!prior) return;
  (redo ? s.undo : s.redo).push(lock(s.draft));
  s.draft = clone(prior);
  s.notice = '';
}
export function seal(s: Desk) {
  s.undo = [];
  s.redo = [];
}
export function scoped({ s, d }: Context) {
  return d.destinations.some(
    (c) =>
      c.id === s.channelRef &&
      c.workspaceAccessRefs.includes(s.workspaceId) &&
      c.platformRef === 'youtube',
  );
}
