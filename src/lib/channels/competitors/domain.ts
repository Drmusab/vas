import type {
  CompetitorProfile,
  ChannelsFixtureDataset,
  CrossModuleHandoffPreview,
} from '../domain.ts';
export type Data = ChannelsFixtureDataset;
export const roles = [
  'Direct',
  'Adjacent',
  'Aspirational',
  'Emerging',
  'Format',
  'Substitute',
] as const;
export type Role = (typeof roles)[number];
export const statuses = ['Tracked', 'Candidate', 'Paused', 'Archived'] as const;
export type Status = (typeof statuses)[number];
export const modes = [
  'Observatory',
  'Registry',
  'Landscape',
  'Benchmarks',
  'Outliers',
  'Patterns',
  'Changes',
  'Whitespace',
  'Creative Transfer',
  'Evidence & Handoffs',
] as const;
export type Mode = (typeof modes)[number];
export type Tracking = {
  revision: number;
  primary: Role;
  roles: Role[];
  locale: string;
  lists: string[];
  state: Status;
  created: string;
  updated: string;
  policy: string;
  scope: string;
};
export type Profile = CompetitorProfile & { tracking: Tracking };
export type Fields = {
  name: string;
  channel: string;
  primary: Role;
  roles: Role[];
  niche: string;
  locale: string;
  position: string;
  cadence: string;
  formats: string;
};
export const actions = [
  'acquire',
  'display',
  'compute',
  'retain',
  'export',
  'assist',
  'share',
] as const;
export type Action = (typeof actions)[number];
export type Permission = 'permitted' | 'restricted' | 'unknown';
export type Policy = {
  id: string;
  ws: string;
  permissions: Record<Action, Permission>;
  expires: string | null;
  terms: string;
};
export const formats = ['Explainer', 'Case study', 'Short', 'Demo', 'Series'] as const;
export const topics = ['AI agents', 'Workflows', 'Memory', 'Visual design', 'Automation'] as const;
export type Format = (typeof formats)[number];
export type Topic = (typeof topics)[number];
export type ProfileShift =
  | 'Format adoption'
  | 'Format withdrawal'
  | 'Cadence shift'
  | 'Topic expansion'
  | 'Topic contraction'
  | 'Series launch'
  | 'Positioning change'
  | 'Bio change'
  | 'Content unavailable'
  | 'Cross-platform expansion';
export type Observation = Readonly<{
  id: string;
  ws: string;
  owner: string;
  channel: string;
  ref: string;
  platform: string;
  format: Format;
  topic: Topic;
  locale: string;
  title: string;
  description: string;
  thumbnail: string;
  hook: string;
  mechanisms: string[];
  promotion: 'Organic' | 'Paid' | 'Unknown';
  metric: string;
  views: number | null;
  published: string;
  observed: string;
  retrieved: string;
  age: number;
  window: string;
  purpose: 'Subject' | 'Baseline' | 'Earlier' | 'Profile';
  context?: { type: ProfileShift; value: string };
  source: string;
  policy: string;
  availability: 'Available' | 'Restricted' | 'Unknown' | 'Partial' | 'Stale';
  classification: 'Observed' | 'Provider-reported';
  expires: string | null;
  simulated: true;
}>;
export type Filter = {
  query: string;
  platform: string;
  niche: string;
  locale: string;
  role: string;
  status: string;
  list: string;
  days: number;
};
export type Method = {
  platform: string;
  metric: string;
  format: string;
  topic: string;
  locale: string;
  promotion: string;
  age: number;
  tolerance: number;
  minimum: number;
  window: string;
  baseline: 'Channel' | 'Cohort';
  low: number;
  high: number;
};
export type Cohort = {
  id: string;
  ws: string;
  revision: number;
  owners: string[];
  method: Method;
  filters: Filter;
  at: string;
  methodRef: string;
};
export type Reason = { code: string; explanation: string; severity: 'limited' | 'ineligible' };
export type Result = {
  subject: string;
  cohort: string;
  refs: string[];
  reasons: Reason[];
  excluded: string[];
  permission: Permission;
  status: 'eligible' | 'limited' | 'ineligible';
  median: number | null;
  range: [number, number] | null;
  ratio: number | null;
  classification: 'Positive' | 'Negative' | 'Baseline range' | 'Insufficient evidence' | 'Blocked';
};
export type Run = { cohort: Cohort; results: Result[] };
export type Position = {
  owner: string;
  observations: string[];
  depth: number;
  breadth: number;
  access: number;
  diversity: number;
  version: string;
  basis: string;
};
export type Change = {
  id: string;
  before: string;
  after: string;
  type: string;
  detected: string;
  implication: string;
  alternative: string;
};
export const lifecycles = [
  'Candidate',
  'Under review',
  'Reviewed',
  'Contradicted',
  'Retired',
] as const;
export type Pattern = {
  id: string;
  name: string;
  category: string;
  mechanism: string;
  constraint: string;
  alternative: string;
  status: (typeof lifecycles)[number];
  revision: number;
  at: string;
  experiments: string[];
  evidence: string[];
};
export const destinations = {
  'Analyze → Experiments': 'Test the proposed mechanism against a control',
  'Idea Lab': 'Explore an original angle',
  Strategy: 'Review differentiation against positioning',
  'Research Lab': 'Investigate the evidence gap',
  'Analyze → Opportunities': 'Evaluate supply and seek demand evidence',
  'Analyze → Learning': 'Review as a candidate lesson only',
} as const satisfies Partial<Record<CrossModuleHandoffPreview['destinationModule'], string>>;
export type Destination = keyof typeof destinations;
export const originality = [
  'Independent wording',
  'Original visual assets',
  'Distinct thumbnail',
  'Independent demonstration',
  'Asset permissions checked',
  'No borrowed branding',
  'Clear differentiation',
];
export type Draft = {
  pattern: string;
  patternRevision: number;
  run: string;
  support: string[];
  counter: string[];
  mechanism: string;
  adaptation: string;
  audience: string;
  format: string;
  constraints: string;
  assets: string;
  experiment: string;
  checks: string[];
  destination: Destination;
  signal: string;
  sample: string[];
  extra: string[];
};
export type Packet = {
  id: string;
  ws: string;
  source: 'Channels → Competitors';
  revision: number;
  created: string;
  status: 'Draft' | 'Under review' | 'Ready' | 'Simulated handoff' | 'Accepted' | 'Returned';
  draft: Draft;
  owners: string[];
  observations: string[];
  policies: string[];
  limitations: string[];
  action: string;
  reviewer: string | null;
  validation: string[];
};
export type Desk = {
  ws: string;
  now: string;
  mode: Mode;
  shareableOnly: boolean;
  filters: Filter;
  selected: string;
  subject: string;
  selection: string[];
  pattern: string;
  cell: string;
  change: string;
  policies: Policy[];
  observations: Observation[];
  positions: Position[];
  changes: Change[];
  reviewed: string[];
  profiles: Profile[];
  patterns: Pattern[];
  patternHistory: Pattern[];
  runs: Run[];
  run: string;
  draft: Draft | null;
  undo: Draft[];
  redo: Draft[];
  packets: Packet[];
  packet: string;
  notice: string;
};
export const hour = 3600000;
export const defaultFilters = (): Filter => ({
  query: '',
  platform: '',
  niche: '',
  locale: '',
  role: '',
  status: 'Tracked',
  list: '',
  days: 30,
});
export const defaults = (): Method => ({
  platform: 'youtube',
  metric: 'YT.views.v1',
  format: 'Explainer',
  topic: 'AI agents',
  locale: 'EN · US',
  promotion: 'Organic',
  age: 48,
  tolerance: 2,
  minimum: 3,
  window: 'Since publication',
  baseline: 'Channel',
  high: 1.75,
  low: 0.7,
});
export const known = <T extends string>(items: readonly T[], value: string): value is T =>
  items.some((x) => x === value);
export const currentRun = (c: Desk) => c.runs.find((x) => x.cohort.id === c.run) ?? c.runs[0];
export const selectedPacket = (c: Desk) => c.packets.findLast((p) => p.id === c.packet);
export const date = (s: string) => s.slice(0, 16).replace('T', ' ') + 'Z';
export const ratioLabel = (r: Result) => (r.ratio === null ? '—' : r.ratio.toFixed(2) + '×');
export const profiles = (d: Data, ws: string) =>
  d.competitors.filter((x): x is Profile => x.workspaceId === ws && !!x.tracking);
export const byId = (c: Desk, id: string) =>
  c.observations.find((x) => x.id === id && x.ws === c.ws);
export const activePattern = (c: Desk) =>
  c.patterns.find((p) => p.id === c.pattern) ?? c.patterns[0];
