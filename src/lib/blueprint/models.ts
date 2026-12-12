export { clone, freeze, uid } from '../script/models.ts';
export const categories = [
  'Content & Explanation',
  'Visual & Motion',
  'Audio & Voiceover',
  'Media & Assets',
  'Rights & Compliance',
  'Production & Handoff',
] as const;
export const modules = [
  'Script',
  'Storyboard',
  'Shot List',
  'Teaching Flow',
  'Research',
  'Narrative Structure',
  'Key Moments',
  'Library',
] as const;
export const reviews = ['Draft', 'Needs review', 'In review', 'Approved', 'Rejected'] as const;
export const lifecycle = ['Proposed', 'Active', 'Superseded', 'Archived'] as const;
export const policies = [
  'General',
  'Data provenance',
  'Archive clearance',
  'Synthetic disclosure',
  'Pronunciation',
  'Accessibility',
  'Authentic archive',
  'Synthetic reconstruction',
] as const;
export const outputs = [
  'Animation',
  'Archive',
  'Voiceover',
  'Synthetic reconstruction',
  'Captions',
  'Graphic',
  'Handoff',
] as const;
export const destinations = ['Runway', 'Resources', 'Readiness', 'Studio'] as const;
export type Module = (typeof modules)[number];
export type Review = (typeof reviews)[number];
export type Life = (typeof lifecycle)[number];
export type Destination = (typeof destinations)[number];
export type Scope = { workspace: string; project: string; episode: string; series: string };
export type Source = Scope & {
  id: string;
  module: Module;
  entity: string;
  revision: string;
  label: string;
  role: string;
};
export type Origin =
  | { kind: 'external'; source: string; revision: string }
  | { kind: 'manual'; author: string; rationale: string };
interface Entity extends Scope {
  id: string;
  revision: string;
  title: string;
  purpose: string;
  review: Review;
}
export type Constraint = {
  id: string;
  kind:
    | 'Editorial'
    | 'Technical'
    | 'Evidence'
    | 'Accessibility'
    | 'Style'
    | 'Max seconds'
    | 'Required seconds'
    | 'Resolution';
  text: string;
};
export type Requirement = Entity & {
  kind: 'Requirement';
  ownerSurface?: 'Blueprint' | 'Runway' | 'Resources' | 'Readiness' | 'Studio';
  category: string;
  life: Life;
  policy: (typeof policies)[number];
  origins: Origin[];
  constraints: Constraint[];
  omission: string;
};
export type WorkPackage = Entity & { kind: 'Work package'; scope: string; exception: string };
export type Deliverable = Entity & {
  kind: 'Deliverable';
  output: (typeof outputs)[number];
  format: string;
  spec: string;
  inputs: { id: string; label: string; resolved: boolean }[];
  accessible: boolean;
};
export type Node = Requirement | WorkPackage | Deliverable;
export type Kind = Node['kind'];
export const methods = ['Deterministic', 'Manual review', 'External verification'] as const;
export const verification = [
  'Not tested',
  'Passed',
  'Failed',
  'Pending manual review',
  'Pending external verification',
] as const;
export type Criterion = {
  id: string;
  deliverable: string;
  description: string;
  required: boolean;
  method: (typeof methods)[number];
  status: (typeof verification)[number];
  evidence: string;
  note: string;
};
export const relations = ['Assignment', 'Satisfaction', 'Ownership', 'Dependency'] as const;
export type Relation = (typeof relations)[number];
export const ends: Record<Relation, [Kind, Kind]> = {
  Assignment: ['Requirement', 'Work package'],
  Satisfaction: ['Requirement', 'Deliverable'],
  Ownership: ['Work package', 'Deliverable'],
  Dependency: ['Work package', 'Work package'],
};
export type Link = { kind: Relation; from: string; to: string; reason: string };
export const assumptionStates = [
  'Unverified',
  'Under review',
  'Confirmed',
  'Refuted',
  'Superseded',
] as const;
export type Assumption = {
  id: string;
  statement: string;
  related: string[];
  owner: string;
  date: string;
  evidence: string;
  state: (typeof assumptionStates)[number];
  impact: string;
  resolution: string;
};
export type Disposition =
  | 'Accepted as draft'
  | 'Rejected'
  | 'Deferred'
  | 'Intentional omission'
  | 'Intentional variation'
  | 'Resolved'
  | 'Missing context';
export type Decision = {
  id: string;
  key: string;
  basis: string;
  action: Disposition;
  reason: string;
  target: string;
};
export type Plan = Scope & {
  revision: string;
  number: number;
  parent: string;
  nodes: Node[];
  links: Link[];
  criteria: Criterion[];
  sources: Source[];
  assumptions: Assumption[];
  decisions: Decision[];
};
export const currentScope: Scope = {
  workspace: 'VAS',
  project: 'Restoring the Valley',
  episode: 'Documentary',
  series: 'Field investigations',
};
export function sameScope(a: Scope, b: Scope) {
  return (
    a.project === b.project &&
    a.workspace === b.workspace &&
    a.episode === b.episode &&
    a.series === b.series
  );
}
export function node(plan: Plan, id: string) {
  const n = plan.nodes.find((n) => n.id === id);
  if (!n) throw Error('This record is unavailable. Select another record.');
  return n;
}
export function connected(plan: Plan, id: string, kind: Relation, reverse = false) {
  return plan.links
    .filter((l) => l.kind === kind && (reverse ? l.to : l.from) === id)
    .map((l) => (reverse ? l.from : l.to));
}
export function active(n: Node) {
  return (
    n.kind !== 'Requirement' || (!['Archived', 'Superseded'].includes(n.life) && !n.omission.trim())
  );
}
export function newNode(
  kind: Kind,
  id: string,
  title: string,
  revision: string,
  scope: Scope,
): Node {
  const base = {
    id,
    title,
    purpose: '',
    review: 'Draft' as const,
    revision,
    workspace: scope.workspace,
    project: scope.project,
    series: scope.series,
    episode: scope.episode,
  };
  if (kind === 'Requirement')
    return {
      ...base,
      kind,
      category: categories[0],
      policy: 'General',
      life: 'Proposed',
      origins: [],
      constraints: [],
      omission: '',
    };
  if (kind === 'Work package') return { ...base, kind, scope: '', exception: '' };
  return { ...base, kind, output: 'Graphic', format: '', spec: '', inputs: [], accessible: false };
}
export type Finding = {
  key: string;
  rule: string;
  level: 'Blocker' | 'Review';
  target: string;
  related: string[];
  message: string;
  action: string;
};
export type Proposal = {
  id: string;
  rule: string;
  title: string;
  rationale: string;
  sources: string[];
  target: string;
  package: string;
  policy: Requirement['policy'];
  basis: string;
  confidence: string;
  skill?: string;
};
export type Conflict = {
  key: string;
  basis: string;
  classification: string;
  message: string;
  records: string[];
  deliverable: string;
};
export type Snapshot = { id: string; name: string; plan: Plan; time: string };
