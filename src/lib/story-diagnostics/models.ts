import type { PreviewOrigin } from '../types/production.ts';
import type { MediaAsset } from '../transcript/models';
import type { SourceRecord, Range } from '../key-moments/models';
export { clock, span } from '../key-moments/models.ts';
export const categories = [
  'coherence',
  'structure',
  'continuity',
  'clarity',
  'source-context',
] as const;
export const severities = ['low', 'medium', 'high', 'critical'] as const;
export const strengths = ['unknown', 'weak', 'moderate', 'strong'] as const;
export const dispositions = [
  'suspected',
  'confirmed',
  'dismissed',
  'intentional-exception',
  'repair-proposed',
  'pending-verification',
  'resolved',
  'reopened',
] as const;
export const bases = [
  'deterministic-rule',
  'ai-hypothesis',
  'human-review',
  'external-skill',
] as const;
export const destinations = [
  'Script',
  'Narrative Structure',
  'Storyboard',
  'Studio',
  'Research Lab',
] as const;
export type Category = (typeof categories)[number];
export type Severity = (typeof severities)[number];
export type Strength = (typeof strengths)[number];
export type Disposition = (typeof dispositions)[number];
export type Basis = (typeof bases)[number];
export type Destination = (typeof destinations)[number];
export type Freshness = 'current' | 'stale' | 'source-unavailable';
export type Scope = 'Small' | 'Moderate' | 'Large' | 'Unknown';
export interface Source extends Omit<SourceRecord, 'kind'> {
  kind: SourceRecord['kind'] | 'script' | 'moment' | 'storyboard' | 'voiceover' | 'caption';
  projectId: string;
  title: string;
  owner: string;
  href: string;
  classification: 'Observed' | 'Inferred' | 'Unverified';
  snapshotOnly: boolean;
}
export interface Unit {
  id: string;
  title: string;
  text: string;
  anchorIds: string[];
  beatId: string;
  sceneId: string;
  range: Range;
  requiredContextIds: string[];
  setupRequiresPayoff: boolean;
  payoffId: string;
  bridgeRequired: boolean;
  bridgePresent: boolean;
  certainty: 'qualified' | 'unqualified' | 'unspecified';
  entity: { id: string; attribute: string; value: string } | null;
}
export interface Revision {
  id: string;
  label: string;
  projectId: string;
  workspaceId: string;
  asset: MediaAsset;
  catalog: Record<string, Source>;
  units: Unit[];
  sandbox: boolean;
  origin: string;
}
export interface Finding {
  id: string;
  workspaceId: string;
  projectId: string;
  targetRevisionId: string;
  category: Category;
  title: string;
  explanation: string;
  severity: Severity;
  evidenceStrength: Strength;
  status: Disposition;
  detectionBasis: Basis;
  sourceAnchorIds: string[];
  sourceVersions: Record<string, number>;
  targetEntityId: string;
  ruleKey: string;
  issueKey: string;
  affectedBeatIds: string[];
  affectedSceneIds: string[];
  affectedScriptSectionIds: string[];
  hypothesisIds: string[];
  linkedFindingIds: string[];
  repairProposalIds: string[];
  ownerModule: string;
  reviewRevision: number;
  context: [string, string, string];
  uncertainties: string[];
  complexity: Scope;
  classification: 'Observed' | 'Inferred' | 'Unverified';
  interpretation: string;
  remedy: string;
  origins: string[];
  basisGroup: string;
  lastReview: string;
  still: number;
}
export const causeStates = [
  'proposed',
  'supported',
  'ruled-out',
  'needs-evidence',
  'accepted-for-planning',
] as const;
export interface Hypothesis {
  id: string;
  findingId: string;
  title: string;
  rationale: string;
  supportingAnchorIds: string[];
  contradictingAnchorIds: string[];
  status: (typeof causeStates)[number];
  reviewNote: string;
}
export interface Dependency {
  id: string;
  findingId: string;
  sourceEntityId: string;
  targetEntityId: string;
  targetLabel: string;
  relation: 'direct' | 'indirect' | 'context' | 'hypothesized';
  basis: 'explicit-reference' | 'editor-annotation' | 'local-inference';
  explanation: string;
}
export const strategies = [
  'Clarify Transition',
  'Qualify Claim',
  'Add Setup Earlier',
  'Reduce Repetition',
  'Restore Context',
  'Rewrite a Narrative Bridge',
  'Reorder a Proposed Beat',
  'Add Missing Evidence Reference',
  'Preserve Intentional Ambiguity',
] as const;
export type Operation = {
  kind:
    | 'append'
    | 'replace'
    | 'setup'
    | 'payoff'
    | 'context'
    | 'attribute'
    | 'reorder'
    | 'evidence'
    | 'intent';
  unitId: string;
  text: string;
  referenceId: string;
  position: number;
};
export interface Repair {
  id: string;
  findingId: string;
  targetRevisionId: string;
  targetModule: Destination;
  title: string;
  strategy: (typeof strategies)[number];
  summary: string;
  rationale: string;
  operation: Operation;
  confirmedDependencies: string[];
  assumedRiskIds: string[];
  risks: string[];
  uncertainties: string[];
  evidenceRequired: string[];
  doesNotSolve: string;
  scope: Scope;
  status: 'draft' | 'simulated' | 'approved' | 'rejected' | 'previewed';
  version: number;
  approvedEventId: string | null;
  sourceVersions: Record<string, number>;
  causeId: string | null;
}
export interface Event {
  id: string;
  findingId: string;
  targetId: string;
  kind:
    | 'finding'
    | 'hypothesis'
    | 'repair'
    | 'revalidation'
    | 'intent'
    | 'debt'
    | 'undo'
    | 'redo'
    | 'verification';
  reviewerId: string;
  previousStatus: string;
  nextStatus: string;
  rationale: string;
  targetRevisionId: string;
  entityVersion: number;
  recordedAt: string;
}
export interface Intent {
  id: string;
  findingId: string;
  intention: string;
  rationale: string;
  scope: string;
  owner: string;
  revisionId: string;
  reconsider: string;
}
export const debtStates = [
  'intentional',
  'deferred',
  'awaiting-evidence',
  'awaiting-script-revision',
  'awaiting-external-review',
  'triggered',
  'closed',
] as const;
export interface Debt {
  id: string;
  findingId: string;
  ownerId: string;
  priority: Severity;
  rationale: string;
  revisitCondition: string;
  targetRevisionId: string;
  status: (typeof debtStates)[number];
}
export interface RuleResult {
  key: string;
  ruleId: string;
  targetId: string;
  category: Category;
  severity: Severity;
  result: 'triggered' | 'clear' | 'inconclusive' | 'not-testable';
  explanation: string;
  anchorIds: string[];
  limitations: string[];
}
export interface Receipt {
  id: string;
  findingId: string;
  repairProposalId: string;
  proposalVersion: number;
  baselineRevisionId: string;
  evaluatedRevisionId: string;
  mode: 'sandbox-check';
  outcome: 'passed-local-checks' | 'partial' | 'failed' | 'inconclusive';
  originalResult: 'no-longer-triggered' | 'still-present' | 'inconclusive' | 'not-testable';
  evaluatedRuleIds: string[];
  before: RuleResult[];
  after: RuleResult[];
  unresolvedFindingIds: string[];
  newRegressionFindingIds: string[];
  limitations: string[];
  reviewerDecision: string;
  recordedAt: string;
}
export interface Regression {
  id: string;
  receiptId: string;
  rule: RuleResult;
  status: 'open' | 'reviewed';
  rationale: string;
}
export interface Handoff extends PreviewOrigin {
  id: string;
  proposalId: string;
  findingId: string;
  targetRevisionId: string;
  destination: Destination;
  linkedEntityIds: string[];
  sourceVersions: Record<string, number>;
  requestedChange: string;
  rationale: string;
  operation: Operation;
  proposalVersion: number;
  approvalEventId: string;
  findingReviewRevision: number;
  status: 'previewed';
  label: 'Handoff Preview — Not Sent';
  risks: string[];
  receiptIds: string[];
}
export interface Candidate {
  id?: string;
  title: string;
  category: Category;
  severity: Severity;
  explanation: string;
  targetEntityId: string;
  sourceAnchorIds: string[];
  issueKey: string;
  interpretation: string;
  remedy: string;
  detectionBasis: Basis;
  origin: string;
  basisGroup: string;
  inputType: 'text' | 'references' | 'video-analysis';
  skillId?: string;
  status?: string;
}
export interface CandidateReport {
  candidates: Candidate[];
  rejected: string[];
  duplicates: { candidate: string; canonicalId: string }[];
  conflicts: { candidate: string; canonicalId: string; reason: string }[];
}
export interface Run {
  id: string;
  revisionId: string;
  results: RuleResult[];
  recordedAt: string;
}
export interface Data {
  id: string;
  title: string;
  workspaceId: string;
  currentRevisionId: string;
  revisions: Record<string, Revision>;
  findings: Finding[];
  hypotheses: Hypothesis[];
  dependencies: Dependency[];
  repairs: Repair[];
  events: Event[];
  intents: Intent[];
  debt: Debt[];
  receipts: Receipt[];
  regressions: Regression[];
  handoffs: Handoff[];
  runs: Run[];
  serial: number;
}
export interface Filters {
  query: string;
  category: string;
  severity: string;
  status: string;
  basis: string;
  freshness: string;
  sort: 'Priority' | 'Evidence strength' | 'Dependency impact' | 'Last review';
}
export type MutableSnapshot = Pick<
  Data,
  'findings' | 'hypotheses' | 'repairs' | 'intents' | 'debt'
>;
export const display = (s: string) => s.replaceAll('-', ' ');
