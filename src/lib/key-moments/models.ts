import type { PreviewOrigin } from '../types/production.ts';
import type { MediaAsset } from '../transcript/models';
import type { Interval } from '../scenes-topics/models';
export type Range = Interval;
export const roles = [
  'Reveal',
  'Turning Point',
  'Conflict',
  'Evidence',
  'Explanation',
  'Emotion',
  'Resolution',
  'Demonstration',
  'Reaction',
  'Contrast',
  'Other',
] as const;
export const statuses = [
  'candidate',
  'needs_context',
  'in_review',
  'approved',
  'rejected',
] as const;
export type Role = (typeof roles)[number];
export type Status = (typeof statuses)[number];
export const destinations = [
  'Narrative Structure',
  'Script',
  'Storyboard',
  'Studio',
  'Story Diagnostics',
] as const;
export type Destination = (typeof destinations)[number];
export type RefKind = 'media' | 'transcript' | 'claim' | 'evidence' | 'scene' | 'visual' | 'beat';
export interface SourceRecord {
  id: string;
  kind: RefKind;
  summary: string;
  revision: number;
  available: boolean;
  review: 'illustrative' | 'awaiting review' | 'reviewed';
  range?: Range;
  workspaceId: string;
  assetId: string;
}
export interface Requirement {
  refId: string;
  text: string;
  layer: 'local' | 'narrative' | 'evidence';
  requiredRange?: Range;
  severity: 'warning' | 'blocking';
}
export interface Cut extends Range {
  id: string;
  name: string;
  notes: string;
  revision: number;
}
export interface Moment {
  id: string;
  workspaceId: string;
  assetId: string;
  title: string;
  role: Role;
  range: Range;
  status: Status;
  meaning: string;
  purpose: string;
  contribution: string;
  origin: 'Manual mark' | 'Mock analysis' | 'Imported candidate';
  still: number;
  refs: Record<string, number>;
  segments: [string, string, string];
  requirements: Requirement[];
  cuts: Cut[];
  preferred: string;
  revision: number;
  note: string;
}
export interface Decision {
  id: string;
  momentId: string;
  from: Status;
  to: Status;
  kind: 'review' | 'revalidation';
  reviewer: string;
  reason: string;
  createdAt: string;
  assetVersion: number;
  refs: Record<string, number>;
  cut: Cut;
  revision: number;
  acknowledged: string[];
}
export interface Handoff extends PreviewOrigin {
  id: string;
  workspaceId: string;
  momentId: string;
  destination: Destination;
  assetId: string;
  assetVersion: number;
  original: Range;
  cut: Cut;
  refs: Record<string, number>;
  requirements: Requirement[];
  review: Status;
  reviewRevision: number;
  notes: string;
  targetId: string;
  status: 'Handoff Draft — Not Sent';
}
export const relationTypes = [
  'Supports',
  'Contradicts',
  'Clarifies',
  'Reacts To',
  'References',
  'Complements',
  'Setup For',
  'Payoff Of',
] as const;
export interface Relation {
  id: string;
  from: string;
  to: string;
  type: (typeof relationTypes)[number];
  reason: string;
  refs: string[];
}
export const councilRoles = [
  'Story Advisor',
  'Context Guard',
  'Evidence Check',
  'Studio Handoff Advisor',
] as const;
export interface Recommendation {
  id: string;
  momentId: string;
  role: (typeof councilRoles)[number];
  title: string;
  rationale: string;
  refs: string[];
  priority: 'Normal' | 'High';
  impact: string;
  action: string;
  origin: 'Simulated council';
  status: 'pending' | 'accepted' | 'rejected' | 'dismissed';
  reviewNote: string;
}
export interface Comparison {
  id: string;
  pair: [string, string];
  purpose: string;
  preferred: string;
  reason: string;
}
export interface Project {
  id: string;
  title: string;
  genre: string;
  workspaceId: string;
  asset: MediaAsset;
  records: Record<string, SourceRecord>;
  moments: Moment[];
  decisions: Decision[];
  handoffs: Handoff[];
  relationships: Relation[];
  recommendations: Recommendation[];
  proposals: {
    id: string;
    recommendationId: string;
    momentId: string;
    text: string;
    status: 'draft';
  }[];
  comparisons: Comparison[];
  serial: number;
  imported: boolean;
}
export interface Issue {
  code: string;
  level: 'blocking' | 'warning';
  text: string;
  refId: string;
}
export const display = (s: string) => s.replaceAll('_', ' ');
export const clock = (ms: number) =>
  String(Math.floor(ms / 60000)).padStart(2, '0') +
  ':' +
  String(Math.floor(ms / 1000) % 60).padStart(2, '0');
export const span = (r: Range) => clock(r.startMs) + '–' + clock(r.endMs);
export const seconds = (r: Range) => (r.endMs - r.startMs) / 1000;
export const roleColors: Record<Role, string> = {
  Reveal: '#68d7cc',
  'Turning Point': '#a795eb',
  Conflict: '#ed94be',
  Evidence: '#86cd9c',
  Explanation: '#8cbbe8',
  Emotion: '#dba1da',
  Resolution: '#efc876',
  Demonstration: '#77c6ed',
  Reaction: '#d4a78b',
  Contrast: '#a8a2e5',
  Other: '#9bb4bc',
};
