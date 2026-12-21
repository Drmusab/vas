export { clone, freeze, uid } from '../script/models.ts';
export const modalities = [
  'Live action',
  'Documentary footage',
  'Archive',
  'B-roll',
  'Diagram',
  'Data visualization',
  'Animation',
  'Illustration',
  'Simulation',
  'Screen recording',
  'Map',
  'Typography',
  'AI concept',
  'Placeholder',
] as const;
export const representations = [
  'Recorded original',
  'Archival reference',
  'Reconstruction',
  'Illustration',
  'Simulation',
  'Synthetic concept',
  'Undeclared',
] as const;
export const reviews = [
  'Draft',
  'Needs review',
  'In review',
  'Approved',
  'Rejected',
  'Stale',
] as const;
export const transitions = [
  'Cut',
  'Fade',
  'Dissolve',
  'Hold',
  'Wipe',
  'Progressive reveal',
] as const;
export const materials = [
  'Concept only',
  'Sketch available',
  'Reference available',
  'Asset requested',
  'Awaiting design',
  'Awaiting filming',
  'Rights pending',
  'Asset ready',
  'Blocked',
] as const;
export const rights = ['Unknown', 'Needs review', 'Cleared', 'Not applicable'] as const;
export const destinations = ['Shot List', 'Resources', 'Studio'] as const;
export const triggers = [
  'Text changed',
  'Duration changed',
  'Claim changed',
  'Block moved',
  'Beat changed',
  'Source stale',
  'Block removed',
] as const;
export type Modality = (typeof modalities)[number];
export type Review = (typeof reviews)[number];
export type FrameKind =
  | 'valley'
  | 'interview'
  | 'field'
  | 'mountain'
  | 'sunset'
  | 'map'
  | 'archive'
  | 'plant'
  | 'trend'
  | 'scatter'
  | 'flow'
  | 'captions'
  | 'refraction'
  | 'type'
  | 'blank'
  | 'import';
export interface Reference {
  id: string;
  title: string;
  kind: FrameKind;
  provenance: string;
  origin: string;
  available: boolean;
}
export interface SourceBlock {
  id: string;
  revision: string;
  text: string;
  seconds: number;
  beats: string[];
  claims: string[];
  position: number;
  available: boolean;
  change: string;
}
export interface Anchor {
  id: string;
  source: SourceBlock;
  relation: 'Explains' | 'Illustrates' | 'Contrasts' | 'Quotes' | 'Contextualizes';
}
export interface Truth {
  representation: (typeof representations)[number];
  rights: (typeof rights)[number];
  evidence: 'Not assessed' | 'Needs review' | 'Reviewed';
  disclosure: string;
  sourceNote: string;
}
export const continuityFields = [
  'enter',
  'exit',
  'subject',
  'position',
  'prop',
  'costume',
  'lighting',
  'style',
  'movement',
  'geography',
  'time',
  'setting',
  'graphics',
] as const;
export type Continuity = Record<(typeof continuityFields)[number], string>;
export interface Mark {
  id: string;
  kind: 'Subject' | 'Arrow' | 'Box' | 'Label' | 'Stroke';
  x: number;
  y: number;
  label: string;
  points?: [number, number][];
}
export interface Treatment {
  title: string;
  intent: string;
  description: string;
  modality: Modality;
  asset: string;
  duration: number;
  composition: string;
  camera: string;
  motion: string;
  transition: (typeof transitions)[number];
}
export interface Variant {
  id: string;
  name: string;
  treatment: Treatment;
  status: 'Candidate' | 'Preferred' | 'Approved' | 'Rejected' | 'Adopted';
  panelRevision: string;
}
export interface Panel extends Treatment {
  id: string;
  revision: string;
  shot: string;
  review: Review;
  anchors: Anchor[];
  beats: string[];
  moments: string[];
  truth: Truth;
  continuity: Continuity;
  readiness: (typeof materials)[number];
  need: string;
  acquisition: string;
  guide: 'None' | 'Thirds' | 'Center';
  marks: Mark[];
  variants: Variant[];
}
export interface Sequence {
  id: string;
  title: string;
  sceneIds: string[];
  panels: Panel[];
}
export interface Receipt {
  id: string;
  target: string;
  revision: string;
  panelRevision: string;
  sourceVersions: string[];
  before: string;
  after: string;
  reason: string;
  at: string;
  reviewer: string;
}
export interface Exception {
  key: string;
  state: 'Confirmed' | 'Intentional' | 'Dismissed';
  reason: string;
}
export interface Board {
  id: string;
  workspace?: string;
  project: string;
  title: string;
  revision: string;
  number: number;
  parent: string | null;
  sequences: Sequence[];
  refs: Reference[];
  free: string[];
  receipts: Receipt[];
  exceptions: Exception[];
}
export interface Snapshot {
  id: string;
  board: Board;
  sources: SourceBlock[];
  note: string;
  at: string;
  approved: boolean;
}
export interface Warning {
  id: string;
  panel: string;
  category: 'Script' | 'Continuity' | 'Truth' | 'Materials' | 'Coverage';
  message: string;
  key: string;
}
export const allPanels = (b: Board) => b.sequences.flatMap((s) => s.panels);
export function locate(b: Board, id: string) {
  for (const seq of b.sequences) {
    const index = seq.panels.findIndex((p) => p.id === id);
    if (index >= 0) return { seq, index, panel: seq.panels[index] };
  }
  throw Error('Choose an existing panel.');
}
export function sequence(b: Board, id: string) {
  const seq = b.sequences.find((s) => s.id === id);
  if (!seq) throw Error('Choose an existing sequence.');
  return seq;
}
export const clock = (ms: number) => {
  const s = Math.floor(Math.max(0, ms) / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
export function emptyPanel(id: string, shot: string): Panel {
  return {
    id,
    shot,
    revision: 'initial',
    title: 'Untitled frame',
    intent: '',
    description: '',
    modality: 'Placeholder',
    duration: 8000,
    composition: '',
    camera: '',
    motion: '',
    transition: 'Cut',
    asset: '',
    review: 'Draft',
    anchors: [],
    beats: [],
    moments: [],
    truth: {
      representation: 'Undeclared',
      rights: 'Unknown',
      evidence: 'Not assessed',
      disclosure: '',
      sourceNote: '',
    },
    continuity: Object.fromEntries(continuityFields.map((key) => [key, ''])) as Continuity,
    readiness: 'Concept only',
    need: '',
    acquisition: '',
    guide: 'None',
    marks: [],
    variants: [],
  };
}
export function treatment(p: Treatment): Treatment {
  const {
    title,
    intent,
    description,
    modality,
    duration,
    composition,
    camera,
    motion,
    asset,
    transition,
  } = p;
  return {
    title,
    intent,
    description,
    modality,
    duration,
    composition,
    camera,
    motion,
    asset,
    transition,
  };
}
