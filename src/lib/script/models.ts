import type { RevisionRef } from '../types/production.ts';
export const types = [
  'Narration',
  'Dialogue',
  'On-screen Text',
  'Production Note',
  'Voiceover Direction',
  'Visual Cue',
  'Transition Note',
] as const;
export const statuses = ['Draft', 'Needs Review', 'In Review', 'Approved', 'Rejected'] as const;
export const destinations = ['Storyboard', 'Shot List', 'Studio'] as const;
export const owners = [
  'Research Lab',
  'Narrative Structure',
  'Key Moments',
  'Scenes & Topics',
  'Teaching Flow',
  'Series Studio',
  'Transcript',
  'Story Diagnostics',
] as const;
export const cueTypes = [
  'B-roll',
  'Diagram',
  'Visual illustration',
  'Text overlay',
  'Voiceover direction',
  'Sound effect',
  'Music',
  'Transition',
  'Animation',
  'Shot requirement',
  'Studio note',
];
export const intentions = [
  'Improve clarity',
  'Shorten narration',
  'Expand explanation',
  'Simplify terminology',
  'Improve spoken flow',
  'Adjust tone',
  'Reduce redundancy',
  'Preserve uncertainty',
  'Add qualification',
  'Improve transition',
  'Adapt for audience',
] as const;
export type BlockType = (typeof types)[number];
export type Status = (typeof statuses)[number];
export type Destination = (typeof destinations)[number];
export type Intent = (typeof intentions)[number];
export interface Reviewed {
  id: string;
  status: Status;
}
export interface Source {
  id: string;
  module: (typeof owners)[number];
  title: string;
  excerpt: string;
  revision: string;
  available: boolean;
}
export interface Link {
  id: string;
  target: string;
  revision: string;
  relation: 'supports' | 'quotes' | 'context' | 'narrative-link';
}
export interface Anchor extends Reviewed {
  kind: 'claim' | 'quote' | 'protected-term' | 'review';
  link: string;
  expected: string;
  start: number;
  end: number;
  textRevision: number;
  state: 'valid' | 'needs-reanchor' | 'unresolved';
}
export interface Cue extends Reviewed {
  blockId: string;
  type: string;
  description: string;
  destination: Destination;
  seconds: number;
  scene: string;
}
export interface Block extends Reviewed {
  references?: RevisionRef[];
  type: BlockType;
  text: string;
  textRevision: number;
  speaker: string;
  pause: number;
  speakNote: boolean;
  links: Link[];
  anchors: Anchor[];
  cues: Cue[];
  flags: string[];
}
export interface Section extends Reviewed {
  references?: RevisionRef[];
  title: string;
  beats: string[];
  blocks: Block[];
}
export interface Term {
  id: string;
  text: string;
  hint: string;
  equivalent: string;
  protected: boolean;
}
export interface Context {
  format: string;
  genre: string;
  audience: string;
  language: string;
  style: string;
  voice: string;
  objective: string;
  promise: string;
  series: string;
  structure: string;
  budget: number;
  wpm: number;
  rates: Record<string, number>;
}
export interface Proposal extends Reviewed {
  blockId: string;
  draftId: string;
  textRevision: number;
  before: string;
  after: string;
  intention: Intent;
  rationale: string;
  outcome: 'Proposed' | 'Accepted' | 'Rejected' | 'Kept for review';
  appliedRevision?: number;
}
export interface ReviewEvent {
  id: string;
  target: string;
  draftId: string;
  revision: number;
  before: Status;
  after: Status;
  rationale: string;
  reviewer: string;
  at: string;
  warnings?: string[];
}
export interface Comment {
  id: string;
  target: string;
  text: string;
  resolved: boolean;
}
export interface Draft {
  id: string;
  documentId: string;
  project: string;
  workspace: string;
  title: string;
  number: number;
  label: string;
  parent: string | null;
  revision: number;
  context: Context;
  sections: Section[];
  terms: Term[];
  proposals: Proposal[];
  events: ReviewEvent[];
  comments: Comment[];
}
export interface Snapshot {
  id: string;
  parent: string | null;
  note: string;
  created: string;
  draft: Draft;
}
export interface Handoff {
  schemaVersion: 1;
  workspace: string;
  project: string;
  references: RevisionRef[];
  id: string;
  documentId: string;
  draftId: string;
  sourceRevision: number;
  destination: Destination;
  blockIds: string[];
  cueIds: string[];
  blocks: Block[];
  warnings: string[];
  readiness: 'Needs review' | 'Ready for production review';
  status: 'Preview · Not sent';
}
export const blocks = (d: Draft) => d.sections.flatMap((s) => s.blocks);
export const uid = (kind: string) => kind + '-' + crypto.randomUUID();
export const clone = <T>(value: T): T => structuredClone(value);
export function freeze<T>(v: T): T {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) {
    for (const child of Object.values(v)) freeze(child);
    Object.freeze(v);
  }
  return v;
}
export function snapshot(
  d: Draft,
  id: string,
  note: string,
  created = new Date().toISOString(),
): Snapshot {
  return freeze({ id, parent: d.parent, note, created, draft: clone(d) });
}
export function newBlock(id: string, type: BlockType = 'Narration', text = ''): Block {
  return {
    id,
    type,
    text,
    textRevision: 1,
    status: 'Draft',
    speaker: '',
    pause: 0,
    speakNote: false,
    links: [],
    anchors: [],
    cues: [],
    flags: [],
  };
}
export function findBlock(d: Draft, id: string) {
  const b = blocks(d).find((b) => b.id === id);
  if (!b) throw Error('Choose an existing script block.');
  return b;
}
