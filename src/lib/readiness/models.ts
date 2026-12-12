export { clone, freeze } from '../script/models.ts';
export const templates = [
  'Documentary',
  'Motion Graphics',
  'Live Action',
  'AI-Generated Content',
  'Podcast',
  'Screen Recording',
] as const;
export type Template = (typeof templates)[number];
export type Criticality = 'Hard stop' | 'Required' | 'Optional';
export type Role = 'Executive producer' | 'Production lead' | 'Audio director' | 'Safety lead';
export type Category = 'Approvals' | 'Validations' | 'Clearance';
export type Result = 'Passed' | 'Failed' | 'Not evaluated' | 'Not applicable';
export type Status =
  Result | 'Missing' | 'Stale evidence' | 'Contradiction' | 'Waiver review' | 'Waived';
export type Outcome =
  'Eligible' | 'Eligible with constraints' | 'Blocked' | 'Incomplete' | 'Not evaluated';
export type Decision = 'GO' | 'CONDITIONAL GO' | 'NO-GO';
export type Effective =
  | Decision
  | 'STALE'
  | 'Awaiting authorization'
  | 'Awaiting approval'
  | 'Not evaluated'
  | 'Incomplete'
  | 'Expired'
  | 'Rejected';
export type Rule = {
  id: string;
  title: string;
  module: string;
  entity: string;
  type: string;
  category: Category;
  criticality: Criticality;
  waivable: boolean;
  scope: string;
  purpose: string;
  fix: string;
  owner: string;
  prerequisites: string[];
  maxAgeHours: number;
  method: 'Upstream receipt' | 'Deterministic probe' | 'Manual review';
};
export type Operation = {
  id: string;
  label: string;
  scopes: string[];
  requires: string[];
  depends: string[];
};
export type Target = {
  id: string;
  workspace: string;
  project: string;
  title: string;
  stage: string;
  action: string;
  policyId: string;
  deliverables: string[];
  operations: Operation[];
  forbidden: string[];
};
export type Policy = {
  id: string;
  version: string;
  name: string;
  action: string;
  template: Template | 'Unregistered';
  rules: Rule[];
  roles: Role[];
  conditional: boolean;
  validityHours: number;
};
export type Source = {
  project: string;
  module: string;
  entity: string;
  revision: string;
  facts: Record<string, string>;
  label: string;
};
export type Evidence = {
  id: string;
  project: string;
  module: string;
  entity: string;
  revision: string;
  type: string;
  scope: string;
  verified: string;
  expires?: string;
  fingerprint: string;
  result: Result;
  provenance: 'Upstream fixture' | 'Local attestation' | 'Imported local manifest';
  category: Category;
  detail: string;
};
export type Capabilities = {
  revision: string;
  media: string[];
  assets: string[];
  schema: string;
  deliverables: string[];
  tracks: string[];
  audio: string;
  fps: number;
  height: number;
  features: string[];
};
export type Probe = { revision: string; deliverable: string; findings: string[] };
export type Waiver = {
  id: string;
  target: string;
  policy: string;
  version: string;
  rule: string;
  reviewer: string;
  scope: string;
  rationale: string;
  expires: string;
  evidenceKey: string;
};
export type Inputs = {
  sources: Source[];
  receipts: Evidence[];
  capabilities: Capabilities | null;
  waivers: Waiver[];
};
export type Row = {
  rule: Rule;
  status: Status;
  reason: string;
  receiptIds: string[];
  revision: string;
  verified: string;
  blocks: boolean;
  fingerprint: string;
  waiver?: string;
};
export type Scope = {
  allowed: string[];
  prohibited: string[];
  included: string[];
  excluded: string[];
};
export type Finding = {
  id: string;
  entities: string[];
  receipts: string[];
  reason: string;
  action: string;
  severity: 'Blocker' | 'Review';
};
export type Evaluation = {
  id: string;
  target: string;
  project: string;
  policy: string;
  version: string;
  at: string;
  outcome: Outcome;
  rows: Row[];
  scope: Scope;
  key: string;
  contradictions: Finding[];
  probe: Probe | null;
  reasons: string[];
};
export type Approval = { id: string; user: string; role: Role; at: string };
export type Authorization = {
  id: string;
  target: string;
  evaluation: string;
  key: string;
  policy: string;
  version: string;
  decision: Decision;
  scope: Scope;
  at: string;
  expires: string;
  reason: string;
  approvals: Approval[];
  evidence: string[];
  revisions: Record<string, string>;
};
export type Request = {
  id: string;
  target: string;
  evaluation: string;
  key: string;
  scope: Scope;
  reason: string;
  approvals: Approval[];
  expires: string;
};
export type Audit = {
  id: string;
  target: string;
  event: string;
  revision: string;
  at: string;
  actor: string;
  detail: string;
  refs: string[];
};
export type Draft = {
  allowed: string[];
  note: string;
  template: Template;
  conditional: boolean;
  extraReview: boolean;
  waiverRule: string;
  waiverReason: string;
  waiverHours: number;
};
export type Blocker = {
  id: string;
  rules: string[];
  owner: string;
  action: string;
  severity: Criticality;
  dependencies: string[];
  entities: string[];
  status: string;
  trigger: string;
};
export const startClock = '2026-11-13T10:24:00.000Z';
export const later = (clock: string, hours: number) =>
  new Date(Date.parse(clock) + hours * 3600000).toISOString();
export const unique = (x: string[]) => [...new Set(x)].sort();
export const evidenceIds = (e: Evaluation) => unique(e.rows.flatMap((r) => r.receiptIds));
export function fingerprint(s: Source) {
  return JSON.stringify(Object.entries(s.facts).sort(([a], [b]) => a.localeCompare(b)));
}
export const people: { id: string; name: string; role: Role }[] = [
  { id: 'mara', name: 'Mara Ellis', role: 'Executive producer' },
  { id: 'jo', name: 'Jo Rivera', role: 'Production lead' },
  { id: 'aya', name: 'Aya Malik', role: 'Audio director' },
  { id: 'lee', name: 'Lee Park', role: 'Safety lead' },
];
