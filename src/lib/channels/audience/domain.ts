import type { ChannelsFixtureDataset, CrossModuleHandoffPreview } from '../domain.ts';
import type { Release } from '../publishing/repository.ts';

export type Scope = {
  d: ChannelsFixtureDataset;
  items: readonly Release[];
  ws: string;
  dropLegacyHistory?: (id: string) => void;
};
export type NativeKind = 'Comment' | 'Reply' | 'DM' | 'Mention' | 'Review' | 'Chat';
export type Category =
  | 'Question'
  | 'Example request'
  | 'Correction report'
  | 'Topic request'
  | 'Disagreement'
  | 'Accessibility'
  | 'Source request'
  | 'Possible spam'
  | 'Unclear'
  | 'Privacy';
export interface NativeInteractionIdentity {
  platformId: string;
  destinationChannelRef: string;
  objectNamespace: string;
  externalInteractionId: string;
}
export interface Observation extends NativeInteractionIdentity {
  id: string;
  workspaceId: string;
  kind: NativeKind;
  visibility: 'Public' | 'Private';
  actor: string;
  body: string;
  publicationRef: string | null;
  externalPublicationId: string | null;
  expectedRevision: string | null;
  conversation: string;
  parent: string | null;
  outgoing: boolean;
  partial: boolean;
  created: string | null;
  observed: string;
  category: Category;
  availability: 'Available' | 'Removed' | 'Restricted' | 'Expired' | 'Missing';
}
export type Interaction = Observation & {
  key: string;
  revision: number;
  prior: { revision: number; body: string; observed: string }[];
  retainUntil: string;
};
export type Draft = {
  body: string;
  locale: 'en' | 'ar';
  recipient: string;
  mode: 'Manual' | 'Direct' | 'Private';
  evidence: string | null;
  notes: string;
  classification: Category | null;
  target: Target;
  counter: string | null;
  reason: string;
  disposition: 'Retain' | 'Escalate' | 'Hide' | 'Delete';
  broad: boolean;
};
export interface Review {
  id: string;
  revision: number;
  snapshot: string;
  digest: string;
  material: string;
  reviewedAt: string;
  reviewer: string;
  outcome: 'Approved' | 'Returned';
  reasons: string[];
}
export type Occurrence = 'Response' | 'Follow-up';
export interface Editorial {
  draft: Draft;
  revision: number;
  saved: number;
  undo: Draft[];
  redo: Draft[];
  history: { revision: number; draft: Draft }[];
  reviews: Review[];
  authorization: { id: string; review: string; expires: string; policy: string } | null;
  owner: string;
  watch: boolean;
  alternative: string | null;
  occurrence: Occurrence;
  moderation: {
    revision: number;
    reason: string;
    action: 'Retain' | 'Escalate' | 'Hide' | 'Delete';
    state: 'Proposed' | 'Reviewed' | 'Rejected';
    broad: boolean;
    at: string;
  } | null;
}
export interface Attempt {
  id: string;
  key: string;
  number: number;
  previous: string | null;
  interaction: string;
  draftRevision: number;
  snapshot: string;
  digest: string;
  reviewRef: string;
  authorizationRef: string;
  capability: string;
  destination: string;
  adapter: string;
  at: string;
  occurrence: Occurrence;
}
export interface Receipt {
  id: string;
  attempt: string;
  outcome: 'Unknown' | 'Confirmed' | 'Absent';
  origin: 'Manual rehearsal' | 'Reconciliation';
  external: string | null;
  at: string;
}
export const targets = {
  'Research Lab': 'Check evidence and qualifications',
  'Story Intelligence': 'Review explanation clarity',
  'Idea Lab': 'Consider a new topic',
  'Series Studio': 'Consider a continuation',
  'Studio Hub': 'Review production quality',
  'Analyze → Audience': 'Assess with wider data',
  Analyze: 'Inspect retention evidence',
  Strategy: 'Review audience needs',
  'Channels → Publishing': 'Check published metadata',
  'Channels → Operations': 'Investigate an operational issue',
} as const satisfies Partial<Record<CrossModuleHandoffPreview['destinationModule'], string>>;
export type Target = keyof typeof targets;
export type Resolution = {
  ref: string;
  reviewer: string;
  at: string;
  explanation: string;
  followUp: boolean;
};
export interface FeedbackEvidencePacket {
  id: string;
  workspaceId: string;
  revision: number;
  interaction: string;
  nativeRevision: number;
  snapshot: string;
  target: Target;
  publication: string | null;
  publishedRevision: string | null;
  sources: string[];
  category: Category;
  observation: string;
  interpretation: string;
  counter: string | null;
  counterRevision: number | null;
  coverage: string;
  privacy: string;
  expires: string;
  created: string;
  stage: 'Proposed' | 'Routed' | 'Accepted' | 'Declined' | 'Resolved' | 'Invalidated';
  resolution: Resolution | null;
}
export interface Community {
  workspaceId: string;
  permissionEpoch: number;
  now: string;
  lastImport: string;
  refresh: 'Imported' | 'Failed';
  duplicates: number;
  records: Interaction[];
  edits: Record<string, Editorial>;
  attempts: Attempt[];
  receipts: Receipt[];
  packets: FeedbackEvidencePacket[];
  purgeLog: { id: string; at: string; affected: string[]; reason: string }[];
  events: { id: string; at: string; detail: string }[];
}
export const hour = 3600000;
export const stamp = (i: Interaction) => i.id + '@' + i.revision;
export const category = (c: Community, i: Interaction) =>
  c.edits[i.id]?.draft.classification ?? i.category;
export const audit = (c: Community, id: string, detail: string) => {
  c.events.unshift({ id, at: c.now, detail });
};
