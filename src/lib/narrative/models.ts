import type { PreviewOrigin } from '../types/production.ts';
import type { MediaAsset } from '../transcript/models';
export type Review = 'draft' | 'in_review' | 'approved' | 'rejected';
export const roles = [
  'hook',
  'context',
  'problem',
  'explanation',
  'evidence',
  'contrast',
  'demonstration',
  'transition',
  'reveal',
  'consequence',
  'resolution',
  'takeaway',
] as const;
export type Role = (typeof roles)[number];
export const linkTypes = [
  'requires_context',
  'concept_prerequisite',
  'evidence_support',
  'contrast',
  'callback',
  'editorial_reference',
] as const;
export type LinkType = (typeof linkTypes)[number];
export const frameworks = [
  'Educational',
  'Documentary',
  'Investigative',
  'Tutorial',
  'Interview',
  'Historical',
  'Technical Explainer',
  'Case Study',
  'Dramatic',
  'Optional nine-beat scaffold',
] as const;
export interface Anchor {
  id: string;
  workspaceId: string;
  projectId: string;
  type:
    | 'media'
    | 'transcript'
    | 'scene'
    | 'key_moment'
    | 'research_source'
    | 'claim'
    | 'evidence'
    | 'series_bible';
  targetId: string;
  sourceRevision: number;
  label: string;
  mediaAssetId?: string;
  startMs?: number;
  endMs?: number;
}
export interface SourceUnit {
  id: string;
  label: string;
  position: number;
  anchorIds: string[];
  beatIds: string[];
  startMs: number;
  endMs: number;
}
export interface Chapter {
  id: string;
  title: string;
  summary: string;
  role: Role;
  beatIds: string[];
  review: Review;
}
export interface Beat {
  id: string;
  chapterId: string;
  title: string;
  description: string;
  purpose: string;
  role: Role;
  anchorIds: string[];
  threadIds: string[];
  durationMs: number;
  review: Review;
  revision: number;
  factual: boolean;
  draft: boolean;
  tension: number;
  clarity: number;
  annotation: string;
}
export interface Thread {
  id: string;
  title: string;
  description: string;
  color: string;
}
export interface Link {
  id: string;
  from: string;
  to: string;
  type: LinkType;
  explanation: string;
  review: Review;
  draft: boolean;
}
export type PromiseStatus =
  'proposed' | 'active' | 'resolved' | 'unresolved' | 'needs_review' | 'intentionally_open';
export interface PromiseLink {
  id: string;
  setupId: string;
  payoffId: string | null;
  description: string;
  expected: string;
  planned: string;
  status: PromiseStatus;
  anchorIds: string[];
  notes: string;
  exception: string;
  setupRevision: number;
}
export type CouncilRole =
  | 'Story Beat Architect'
  | 'Reveal Timing Advisor'
  | 'Hook–Payoff Bridge'
  | 'Continuity Guardian'
  | 'Research Advisor'
  | 'Source Auditor';
export type ProposalAction =
  | { type: 'edit'; beatId: string; title: string; purpose: string }
  | { type: 'move_chapter'; chapterId: string; index: number }
  | { type: 'review'; beatId: string };
export interface Proposal {
  id: string;
  role: CouncilRole;
  title: string;
  rationale: string;
  impact: string;
  beatIds: string[];
  chapterIds: string[];
  anchorIds: string[];
  priority: 'normal' | 'high';
  origin: 'simulated' | 'editor';
  review: 'proposed' | 'approved' | 'rejected';
  baseRevision: number;
  action: ProposalAction;
  reviewNote: string;
}
export interface Finding {
  id: string;
  kind: 'mechanical' | 'editorial';
  severity: 'blocking' | 'review' | 'info';
  message: string;
  beatIds: string[];
  entityId?: string;
}
export interface Revision {
  id: string;
  number: number;
  action: string;
  affectedIds: string[];
}
export interface NarrativeData {
  id: string;
  workspaceId: string;
  projectId: string;
  title: string;
  framework: string;
  revision: number;
  review: Review;
  asset: MediaAsset;
  chapters: Chapter[];
  beats: Beat[];
  threads: Thread[];
  anchors: Anchor[];
  sourceOrder: SourceUnit[];
  chapterOrder: string[];
  links: Link[];
  promises: PromiseLink[];
  proposals: Proposal[];
  observations: Finding[];
  revisions: Revision[];
}
export interface Resolution {
  available: boolean;
  stale: boolean;
  status: string;
  text: string;
  owner: string;
  revision: number | null;
  href?: string;
  factualSupport: boolean;
}
export interface Handoff extends PreviewOrigin {
  destination: 'Script' | 'Storyboard';
  status: 'preview';
  applied: false;
  workspaceId: string;
  projectId: string;
  structureId: string;
  narrativeRevision: number;
  framework: string;
  beatIds: string[];
  chapterOrder: string[];
  sourceAnchors: Anchor[];
  warnings: Finding[];
}
export type Command =
  | { type: 'chapter'; id: string; index: number }
  | { type: 'move'; id: string; chapterId: string; index: number }
  | {
      type: 'edit';
      id: string;
      title: string;
      role: Role;
      description: string;
      purpose: string;
      durationMs: number;
      threadIds: string[];
      factual: boolean;
    }
  | { type: 'add'; chapterId: string }
  | { type: 'duplicate'; id: string }
  | { type: 'remove'; id: string; confirmed: boolean }
  | { type: 'anchor'; id: string; anchorId: string }
  | { type: 'review'; id: string; review: Review }
  | { type: 'link'; link: Link }
  | { type: 'remove_link'; id: string }
  | { type: 'promise'; promise: PromiseLink }
  | { type: 'framework'; value: string }
  | { type: 'proposal'; proposal: Proposal }
  | { type: 'decide'; id: string; decision: 'approved' | 'rejected'; note: string }
  | { type: 'refresh_proposal'; id: string }
  | { type: 'structure_review' };
export interface History {
  past: NarrativeData[];
  future: NarrativeData[];
}
