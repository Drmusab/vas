import type { PreviewOrigin } from '../types/production.ts';
import type { SourceRecord } from '../key-moments/models';
import type { Interval } from '../scenes-topics/models';
export { clock } from '../key-moments/models.ts';
export const functions = [
  'Prior Knowledge',
  'Core Explanation',
  'Worked Example',
  'Misconception Check',
  'Knowledge Check',
  'Transfer Task',
  'Definition',
  'Demonstration',
  'Guided Practice',
  'Comparison',
  'Analogy',
  'Recap',
  'Reflection',
] as const;
export const states = ['Draft', 'Needs Review', 'Approved', 'Rejected'] as const;
export type Review = (typeof states)[number];
export const destinations = ['Script', 'Storyboard', 'Studio', 'Story Diagnostics'] as const;
export type Destination = (typeof destinations)[number];
export type Source = Omit<SourceRecord, 'kind'> & {
  kind: SourceRecord['kind'] | 'moment';
  owner: string;
  href: string;
};
export interface Reviewed {
  id: string;
  status: Review;
  revision: number;
  reviewedRevision: number;
  refs: Record<string, number>;
}
export interface Unit extends Reviewed {
  title: string;
  function: (typeof functions)[number];
  durationMs: number;
  notes: string;
  requires: string[];
  introduces: string[];
  explains: string[];
  mentions: string[];
  terms: number | null;
  visualDemand: number;
  visualRequired: boolean;
  verbal: string;
  visual: string;
  visualRef: string;
  visualOffsetMs: number;
  redundantText: boolean;
  unexplainedVisual: boolean;
}
export interface Objective extends Reviewed {
  title: string;
  outcome: string;
  action: string;
  audience: string;
  type: 'Remember' | 'Understand' | 'Apply' | 'Analyze' | 'Evaluate' | 'Create';
  concepts: string[];
  unitIds: string[];
  requiresExample: boolean;
  requiresCheck: boolean;
}
export interface Concept {
  id: string;
  title: string;
}
export interface Dependency {
  from: string;
  to: string;
  rationale: string;
}
export interface Deferral {
  id: string;
  conceptId: string;
  from: string;
  to: string;
  rationale: string;
  accepted: boolean;
}
export const checkTypes = [
  'Practical scenario',
  'Prediction',
  'Error analysis',
  'Comparison',
  'Reflection',
  'Explain back',
] as const;
export interface Check extends Reviewed {
  title: string;
  type: (typeof checkTypes)[number];
  objectiveId: string;
  unitId: string;
  concepts: string[];
  prompt: string;
  reasoning: string;
  feedback: string;
}
export interface Lens {
  name: 'Beginner' | 'Intermediate' | 'Expert';
  known: string[];
  vocabulary: string;
  depth: string;
  exampleComplexity: string;
}
export interface Misconception {
  id: string;
  unitId: string;
  category: string;
  original: string;
  sourceId: string;
  rationale: string;
  severity: 'Review' | 'Advisory';
  clarification: string;
  status: 'Open' | 'Draft accepted' | 'Reviewed' | 'Rejected';
  reviewNote: string;
  requestEvidence: boolean;
}
export interface Draft {
  revision: number;
  mode: 'Instructional Design' | 'Explanation Clarity';
  units: Unit[];
  objectives: Objective[];
  concepts: Concept[];
  dependencies: Dependency[];
  deferrals: Deferral[];
  checks: Check[];
  misconceptions: Misconception[];
  lens: Lens;
}
export interface Finding {
  id: string;
  rule: string;
  unitId: string;
  conceptId: string;
  targetId: string;
  severity: 'Blocking' | 'Review' | 'Advisory';
  text: string;
  basis: string;
  suggestion: string;
  fingerprint: string;
}
export interface FindingReview {
  findingId: string;
  fingerprint: string;
  status: 'Dismissed' | 'Resolved';
  reason: string;
}
export type Action =
  | { kind: 'define'; unitId: string; conceptId: string }
  | { kind: 'visual'; unitId: string; text: string }
  | { kind: 'clarify'; id: string; text: string }
  | { kind: 'checkpoint'; unitId: string; objectiveId: string }
  | { kind: 'flow'; draft: Draft }
  | { kind: 'note'; unitId: string; text: string };
export interface Proposal extends Reviewed {
  title: string;
  unitIds: string[];
  findingIds: string[];
  destination: Destination;
  request: string;
  rationale: string;
  baseRevision: number;
  appliedRevision?: number;
  action: Action;
  origin: string;
}
export interface Decision {
  id: string;
  targetId: string;
  kind: 'unit' | 'objective' | 'check' | 'proposal' | 'revalidation';
  from: Review;
  to: Review;
  reviewer: string;
  rationale: string;
  at: string;
  entityRevision: number;
  flowRevision: number;
  refs: Record<string, number>;
}
export interface Handoff extends PreviewOrigin {
  id: string;
  proposalId: string;
  approvalDecisionId: string;
  destination: Destination;
  status: 'Preview Only — Not Sent';
  workspaceId: string;
  assetId: string;
  flowRevision: number;
  proposalRevision: number;
  unitIds: string[];
  refs: Record<string, number>;
  units: Array<Unit & { planned: Interval }>;
  request: string;
  rationale: string;
  dependencies: Dependency[];
  concerns: string[];
  createdAt: string;
}
export interface Run {
  id: string;
  revision: number;
  at: string;
  findings: Finding[];
}
export interface FlowData {
  id: string;
  title: string;
  workspaceId: string;
  assetId: string;
  sources: Record<string, Source>;
  draft: Draft;
  proposals: Proposal[];
  decisions: Decision[];
  handoffs: Handoff[];
  findingReviews: FindingReview[];
  runs: Run[];
  serial: number;
}
export interface Variant {
  baseRevision: number;
  draft: Draft;
  name: string;
  rationale: string;
  preferred: 'A' | 'B' | '';
}
