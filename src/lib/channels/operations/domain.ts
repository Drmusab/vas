import type {
  ChannelIncident,
  ChannelsFixtureDataset,
  ChannelOperation,
  CrossModuleHandoffPreview,
  PublicationRecord,
} from '../domain.ts';
import { freeze } from '../../script/models.ts';
import { canonical, utc } from '../publishing/contract.ts';

export const modes = [
  'Command Center',
  'Incident Focus',
  'Capability Health',
  'Blast Radius',
  'Creative Continuity',
  'Recovery',
  'Reconciliation',
  'Reliability',
  'Postmortem',
] as const;
export type Mode = (typeof modes)[number];
export const phases = [
  'Detected',
  'Triaged',
  'Investigating',
  'Contained',
  'Remediating',
  'Restored',
  'Verifying',
  'Closed',
  'Reopened',
] as const;
export type Phase = (typeof phases)[number];
export const severities = ['critical', 'high', 'medium', 'low'] as const;
export type Severity = ChannelIncident['severity'];
export const sev = (v: Severity) => 'SEV-' + (1 + severities.indexOf(v));
export const categories = [
  'Authentication failure',
  'Credential expiration',
  'Permission drift',
  'Provider unavailability',
  'Rate limit',
  'Publishing failure',
  'Unknown outcome',
  'Partial delivery',
  'Verification failure',
  'Sync delay',
  'Historical gap',
  'Policy restriction',
  'Adapter mismatch',
  'Duplicate suspicion',
  'Dependency failure',
] as const;
export type Category = (typeof categories)[number];
export const columns = {
  publish: 'Publish',
  sync: 'Sync',
  'read-analytics': 'Audience',
  'read-comments': 'Comments',
  'read-publication-status': 'Verify',
  backfill: 'Backfill',
} as const;
export type Cap = keyof typeof columns;
export const caps = Object.keys(columns).filter((k): k is Cap => Object.hasOwn(columns, k));
export const operation = (cap: Cap): ChannelOperation =>
  cap === 'sync' ? 'read-analytics' : cap === 'backfill' ? 'read-comments' : cap;
export type Health =
  | 'Operational'
  | 'Degraded'
  | 'Restricted'
  | 'Unavailable'
  | 'Unknown'
  | 'Stale'
  | 'Manual only'
  | 'Maintenance'
  | 'N/A';
export type Level = 'Confirmed' | 'Potential' | 'Unknown' | 'Unaffected';
export type Outcome =
  | 'Not submitted'
  | 'In progress'
  | 'Acknowledged'
  | 'Confirmed success'
  | 'Confirmed failure'
  | 'Partial success'
  | 'Outcome unknown'
  | 'Reconciliation required'
  | 'Verified success';
export type Operation = Pick<
  PublicationRecord,
  | 'workspaceId'
  | 'publicationIntentRef'
  | 'destinationChannelRef'
  | 'releasePackageRevisionRef'
  | 'operationRef'
> & {
  attempt: string;
  submitted: number;
  contract: string | null;
  fingerprint: string;
  fixture: 'absent' | 'existing' | 'partial' | 'unresolved';
  budget: number;
};
export type Lookup = {
  id: string;
  scope: string;
  attempt: string;
  observed: number;
  kind: 'matched' | 'absent' | 'partial' | 'missing' | 'conflict';
  object: string | null;
  receipt: string | null;
};
export type Grant = {
  id: string;
  scope: string;
  issued: number;
  expires: number;
  effects: Effect[];
  reviewer: string;
};
export type Effect = 'probe' | 'restore access' | 'retry' | 'repair' | 'verify' | 'limited read';
export type Passport = {
  id: string;
  scope: string;
  grant: string;
  issued: number;
  expires: number;
  proof: string;
  incidentRevision: number;
  channel: string;
  cap: Cap;
  release: string | null;
  revoked: boolean;
};
export type Check = {
  code: string;
  name: string;
  method: string;
  result: 'Pass' | 'Fail' | 'Pending' | 'Unknown' | 'N/A';
  reason: string;
  mandatory: boolean;
  proof: string[];
  time: number | null;
};
export type Review = {
  id: string;
  at: number;
  scope: string;
  grant: string;
  checks: Check[];
  reviewer: string;
};
export type Cause = {
  label: string;
  status: 'Proposed' | 'Investigating' | 'Supported' | 'Confirmed' | 'Rejected' | 'Unresolved';
  for: string[];
  against: string[];
  need: string;
  reviewer?: string;
  at?: number;
};
export type Signal = { id: string; owner: string; observed: number; description: string };
export type Timeline = {
  id: string;
  ws: string;
  incident: string;
  revision: number;
  actor: string;
  at: number;
  observed: number;
  kind: string;
  body: string;
  refs: string[];
  operation: string | null;
  simulated: true;
};
export type Interval =
  'Complete' | 'Missing' | 'Partial' | 'Unknown' | 'Backfilling' | 'Unrecoverable';
export type Gap = {
  id: string;
  start: number;
  end: number;
  state: Interval;
  slots: number | null;
  covered: number | null;
  duplicates: number;
  stableIds: boolean;
  compatible: boolean;
  retain: boolean;
  owner: string;
  version: string;
  followUp: string;
  mandatory: boolean;
};
export type StepSpec = {
  effect: Effect;
  condition: string;
  impact: string;
  receipt: string;
  stop: string;
};
export type Book = {
  id: string;
  revision: number;
  kind: 'Delivery' | 'Service' | 'Coverage';
  window: number;
  categories: readonly Category[];
  steps: readonly StepSpec[];
};
export type Draft = {
  plan: string;
  continuity: string;
  summary: string;
  worked: string;
  failed: string;
  prevention: string;
  owner: string;
};
export type ProposalTarget = Extract<
  CrossModuleHandoffPreview['destinationModule'],
  | 'AI System → Governance'
  | 'AI System → Evolution Lab'
  | 'AI System → Agents'
  | 'AI System → Skills & Tools'
  | 'Channels → Connected Channels'
  | 'Channels → Publishing'
  | 'Channels → Distribution'
  | 'Calendar'
>;
export type Proposal = {
  id: string;
  incident: string;
  revision: number;
  target: ProposalTarget;
  at: number;
  title: string;
  body: string;
  refs: string[];
  reviewer: string;
  owner: string;
  status: 'Proposed' | 'Reviewed' | 'Follow-up scheduled';
  ws: string;
};
export interface Case extends ChannelIncident {
  severity: Severity;
  revision: number;
  category: Category;
  phase: Phase;
  channel: string;
  cap: Cap;
  fault: Health;
  first: number | null;
  ack: number | null;
  restored: number | null;
  verified: number | null;
  closed: number | null;
  recurrences: number;
  signals: Signal[];
  causes: Cause[];
  related: string[];
  mergedInto: string | null;
  dependency: string;
  unknownDependency: boolean;
  op: Operation | null;
  lookups: Lookup[];
  attempts: string[];
  cooldown: number;
  completed: string | null;
  hardStop: boolean;
  failDownstream: boolean;
  book: string;
  generation: number;
  grant: Grant | null;
  probe: string | null;
  passport: Passport | null;
  running: Effect | null;
  failure: string;
  review: Review | null;
  gaps: Gap[];
  draft: Draft;
  undo: Draft[];
  redo: Draft[];
  reviewedDraft: string | null;
}
export type Filters = {
  search: string;
  channel: string;
  days: number;
  severity: string;
  phase: string;
  category: string;
  sort: 'Impact' | 'Newest' | 'Activity';
  metric: string;
};
export const filters = (): Filters => ({
  search: '',
  channel: '',
  days: 30,
  severity: '',
  phase: '',
  category: '',
  sort: 'Impact',
  metric: '',
});
export type Desk = {
  ws: string;
  now: number;
  mode: Mode;
  selected: string;
  cell: { channel: string; cap: Cap } | null;
  node: string;
  work: string;
  filters: Filters;
  books: Book[];
  events: Timeline[];
  grants: Grant[];
  reviews: Review[];
  passes: Passport[];
  proposals: Proposal[];
  notice: string;
  blocked: boolean;
};
export type Ctx = { d: ChannelsFixtureDataset; s: Desk };
export type Decision = { ok: boolean; code: string; reason: string; refs: string[] };
export const decision = (
  ok: boolean,
  code: string,
  reason: string,
  refs: string[] = [],
): Decision => ({ ok, code, reason, refs });
export const deny = (code: string, reason: string, refs: string[] = []): Decision =>
  decision(false, code, reason, refs);
export const yes = (reason: string, refs: string[] = []): Decision =>
  decision(true, 'OK', reason, refs);
export const min = 60000;
export const stamp = (t: number | null) =>
  t === null ? 'Unknown' : new Date(t).toISOString().slice(5, 16).replace('T', ' ') + 'Z';
export const lock = <T>(x: T): T => freeze(JSON.parse(canonical(x)));
export const cases = ({ d, s }: Ctx) =>
  d.incidents.filter((x): x is Case => x.workspaceId === s.ws && 'phase' in x);
export const valid = (q: Ctx, x: Case) =>
  x.workspaceId === q.s.ws &&
  cases(q).includes(x) &&
  q.d.destinations.some((a) => a.id === x.channel && a.workspaceAccessRefs.includes(q.s.ws));
export const bookRef = (b: Book) => b.id + ' v' + b.revision;
export const book = (q: Ctx, x: Case) => q.s.books.find((b) => bookRef(b) === x.book);
export const scope = (x: Case) =>
  canonical([
    x.workspaceId,
    x.id,
    x.channel,
    x.cap,
    x.book,
    x.generation,
    x.affectedReleaseRefs,
    x.op,
    x.draft.plan,
  ]);
export const events = ({ s }: Ctx, x: Case) =>
  s.events.filter((e) => e.ws === s.ws && e.incident === x.id);
export function log(
  q: Ctx,
  x: Case,
  kind: string,
  body: string,
  refs: string[] = [],
  actor = 'Operations lead',
  observed = q.s.now,
  at = q.s.now,
) {
  const { s } = q;
  if (x.workspaceId !== s.ws) throw Error('Foreign incident');
  const id = 'EV-' + s.ws + '-' + (s.events.length + 1);
  x.revision++;
  x.reviewedDraft = null;
  s.events.push(
    lock({
      id,
      ws: s.ws,
      incident: x.id,
      revision: x.revision,
      actor,
      at,
      observed,
      kind,
      body,
      refs,
      operation: x.op?.operationRef ?? x.operationRefs[0] ?? null,
      simulated: true as const,
    }),
  );
  return id;
}
export const detected = (x: Case) => utc(x.createdAt);
export function message(s: Desk, result: Decision) {
  s.blocked = !result.ok;
  s.notice = result.reason;
  return result;
}
export function open(s: Desk, mode: Mode, x?: Case) {
  if (x && x.workspaceId !== s.ws) return;
  if (x && s.selected !== x.id) {
    s.selected = x.id;
    s.node = '';
    s.work = '';
    s.cell = null;
  }
  if (s.mode !== mode) s.filters.metric = '';
  s.mode = mode;
  s.notice = '';
}
export function invalidate(x: Case) {
  x.generation++;
  x.grant = null;
  x.probe = null;
  x.review = null;
  x.passport = null;
  x.running = null;
  x.restored = null;
  x.failure = '';
}
export const latestAttempt = (x: Case) => x.attempts.at(-1) ?? x.op?.attempt ?? '';
export const currentRelease = ({ d, s }: Ctx, ref: string) =>
  d.releasePackages.find(
    (r) =>
      r.workspaceId === s.ws &&
      r.revisionId === ref &&
      !d.releasePackages.some(
        (n) => n.workspaceId === s.ws && n.id === r.id && n.revision > r.revision,
      ),
  );
