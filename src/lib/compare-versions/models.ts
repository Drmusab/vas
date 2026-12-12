import type { PreviewOrigin } from '../types/production.ts';
import type { Range } from '../key-moments/models';
export { clock, span } from '../key-moments/models.ts';
export type Layer = 'Structural' | 'Textual' | 'Semantic' | 'References' | 'Decisions';
export type Kind = 'Moved' | 'Added' | 'Removed' | 'Modified' | 'Split' | 'Merged' | 'Unresolved';
export type Verdict =
  | 'Pending'
  | 'Accepted'
  | 'Rejected'
  | 'Deferred'
  | 'Needs review'
  | 'Request verification'
  | 'Confirmed shift'
  | 'Dismissed';
export type Risk = 'High' | 'Medium' | 'Low';
export type Ref = {
  id: string;
  target: string;
  version: number;
  current: number;
  available: boolean;
  owner: string;
  label: string;
};
export interface Unit {
  id: string;
  title: string;
  chapter: string;
  text: string;
  refs: Ref[];
  decision: string;
  from: string[];
  key: string;
  possible: string[];
  requires: string[];
  source: Range;
  planned: number;
  still: number;
  origin: string[];
  annotation?: string;
}
export interface Snapshot {
  workspaceId: string;
  id: string;
  project: string;
  module: string;
  schemaVersion: 1;
  revision: string;
  parents: string[];
  label: string;
  createdAt: string;
  author: string;
  status: string;
  units: Unit[];
  promise: string;
  payoff: string;
}
export type Alignment = {
  id: string;
  left: string[];
  right: string[];
  method: string;
  unresolved: boolean;
  reason: string;
};
export interface Warning {
  category: string;
  before: string;
  after: string;
  basis: 'Lexical rule' | 'Fixture annotation';
  explanation: string;
  uncertainty: string;
  action: string;
  risk: Risk;
}
export interface Change {
  id: string;
  session: string;
  group: string;
  left: string[];
  right: string[];
  layer: Layer;
  kind: Kind;
  summary: string;
  field: string;
  before: string;
  after: string;
  risk: Risk;
  warning?: Warning;
  ref?: Ref;
}
export type Decision = { status: Verdict; rationale: string; reviewer: string; wording?: string };
export type Resolution = {
  choice: 'Use A' | 'Use B' | 'Keep base' | 'Manual draft' | 'Defer';
  draft: string;
  rationale: string;
};
export interface Review {
  decisions: Record<string, Decision>;
  matches: Record<string, string>;
  resolutions: Record<string, Resolution>;
  preference: string;
}
export interface Conflict {
  id: string;
  type: string;
  unit: string;
  field: string;
  base: string;
  a: string;
  b: string;
}
export interface Receipt extends PreviewOrigin {
  id: string;
  session: string;
  sourceRevisions: string[];
  destination: string;
  status: 'Handoff Preview — Not Sent';
  accepted: string[];
  decisions: Record<string, Decision>;
  rationale: string;
  reviewer: string;
  createdAt: string;
  warnings: string[];
  units: Unit[];
  promise: string;
  payoff: string;
  resolutions: Record<string, Resolution>;
}
export interface Session {
  id: string;
  baseline: string;
  candidate: string;
  createdAt: string;
  owner: string;
  review: Review;
  past: Review[];
  future: Review[];
  alternate: string;
  mergeBase: string;
  receipts: Receipt[];
  events: {
    id: string;
    target: string;
    from: string;
    to: string;
    rationale: string;
    reviewer: string;
    at: string;
  }[];
}
export const layers: Layer[] = ['Structural', 'Textual', 'Semantic', 'References', 'Decisions'];
export const emptyReview = (): Review => ({
  decisions: {},
  matches: {},
  resolutions: {},
  preference: '',
});
export const copy = <T>(x: T): T => structuredClone(x);
function freeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) freeze(child);
  }
  return value;
}
export function capture(s: Snapshot) {
  const snap = copy(s);
  if (
    !snap.id ||
    !snap.revision ||
    !snap.project ||
    !snap.workspaceId ||
    new Set(snap.units.map((u) => u.id)).size !== snap.units.length
  )
    throw Error('Invalid snapshot identity or duplicate unit IDs.');
  return freeze(snap);
}
export function validatePair(a: Snapshot | undefined, b: Snapshot | undefined) {
  if (
    !a ||
    !b ||
    a.workspaceId !== b.workspaceId ||
    a.project !== b.project ||
    a.schemaVersion !== b.schemaVersion ||
    a.id === b.id ||
    a.revision === b.revision
  )
    throw Error('Choose distinct revisions from the same project and schema.');
}
export const textOf = (units: Unit[]) => units.map((u) => u.text).join('\n\n');
