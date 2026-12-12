export { clone, freeze, uid } from '../script/models.ts';
export const lanes = [
  'Motion graphics',
  'Archive acquisition',
  'Voiceover',
  'Editorial assembly',
  'Quality control',
  'Live action',
  'AI generation',
] as const;
export type Lane = (typeof lanes)[number];
export const dependencyTypes = ['FS', 'SS', 'FF', 'SF'] as const;
export type Type = (typeof dependencyTypes)[number];
export const presets = ['Balanced', 'Fast Delivery', 'Quality First', 'Custom'] as const;
export type Preset = (typeof presets)[number];
export type SourceRef = { id: string; revision: string; label: string };
export type Contract = {
  id: string;
  project: string;
  workspace: string;
  series: string;
  episode: string;
  revision: string;
  package: SourceRef;
  requirements: SourceRef[];
  outputs: SourceRef[];
  sources: SourceRef[];
  references: { requirement: string; outputs: string[]; sources: string[] }[];
  dependencies: {
    from: string;
    to: string;
    fromRevision: string | null;
    toRevision: string | null;
  }[];
  criteria: string[];
  signature: string;
  criteriaSpec: string;
  outputSpec: string;
  scopeSpec: string;
  inputSpec: string;
};
export type Item = { id: string; title: string; package: string; refs: string[] };
export type Window = [number, number]; // Wall-clock minutes from local midnight. An end past 1440 denotes an overnight shift.
export type Calendar = {
  id: string;
  zone: string;
  weekdays: number[];
  windows: Window[];
  exceptions: Record<string, Window[]>;
};
export type Task = {
  id: string;
  lane: Lane;
  minutes: number;
  effort: number;
  calendar: string;
  startAfter?: string;
  finishBy?: string;
  fixedStart?: string;
  provenance:
    'Expert estimate' | 'Initial assumption' | 'Verified historical' | 'Simulated AI estimate';
  estimateNote: string;
  min?: number;
  max?: number;
  demand: { resource: string; units: number; capability: string }[];
};
export type Edge = {
  id: string;
  from: string;
  to: string;
  type: Type;
  lag: number;
  calendar: string;
  allowLead: boolean;
};
export type Milestone = {
  id: string;
  title: string;
  target: string;
  protected: boolean;
  items: string[];
};
export type Plan = {
  project: string;
  revision: string;
  baseline: string;
  capacityPin: string;
  start: string;
  calendar: string;
  tasks: Task[];
  edges: Edge[];
  milestones: Milestone[];
  pins: Record<string, string>;
  assumptions: string[];
  capacityOverrides: Record<string, number>;
  conditions: string[];
};
export type Resource = {
  id: string;
  title: string;
  capacity: number;
  calendar: string;
  capabilities: string[];
  bookings: { id: string; start: string; finish: string; units: number }[];
};
export type Context = {
  project: string;
  items: Item[];
  contracts: Contract[];
  calendars: Calendar[];
  resources: { revision: string; stale: boolean; rows: Resource[] };
  actuals: {
    id: string;
    started: string;
    asOf: string;
    worked: number;
    remaining: number;
    finished?: string;
  }[];
  fixture: boolean;
};
export type Finding = { code: string; message: string; ids: string[]; blocking: boolean };
export type Position = {
  id: string;
  start: number;
  finish: number;
  latestStart: number;
  latestFinish: number;
  float: number;
  free: number;
  critical: boolean;
  blockers: string[];
};
export type Gate = { id: string; at: number; target: number; late: boolean; drivers: string[] };
export type Result = {
  rows: Position[];
  gates: Gate[];
  findings: Finding[];
  finish: number | null;
  minutes: number;
  paths: string[][];
  truncated: boolean;
};
export type Conflict = {
  resource: string;
  state:
    'Over capacity' | 'At risk' | 'Missing capacity data' | 'Stale snapshot' | 'Missing capability';
  from: number;
  to: number;
  ids: string[];
  load: number;
  available: number;
};
export type Baseline = {
  id: string;
  plan: Plan;
  result: Result;
  sources: Contract[];
  calendars: Calendar[];
  resourceRevision: string;
  author: string;
  at: string;
};
export type Revision = {
  id: string;
  parent: string;
  reason: string;
  items: string[];
  edges: string[];
  sources: string[];
  findings: string[];
  author: string;
  at: string;
};
export type Receipt = {
  id: string;
  trigger: string;
  baseline: string;
  alternatives: string[];
  decision: string;
  assumptions: string[];
  tradeoff: string;
  before: number | null;
  after: number | null;
  revision: string;
  author: string;
  at: string;
};
export const MIN = 60000,
  DAY = 1440;
export function instant(s: string) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(s))
    throw Error('Supply a timestamp with an explicit UTC offset.');
  const m = Date.parse(s) / MIN;
  const day = s.slice(0, 10);
  if (!Number.isInteger(m) || new Date(day + 'T00:00Z').toISOString().slice(0, 10) !== day)
    throw Error('Use a valid date at whole-minute precision.');
  return m;
}
export const iso = (m: number) => new Date(m * MIN).toISOString();
export const hours = (m: number) => Number((m / 60).toFixed(2)) + ' h';
export function stamp(m: number | null, zone = 'UTC') {
  return m === null
    ? 'Unscheduled'
    : new Intl.DateTimeFormat('en-GB', {
        timeZone: zone,
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(m * MIN);
}
