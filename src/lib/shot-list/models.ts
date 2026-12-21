import { clone, freeze, uid } from '../script/models.ts';
export { clone, freeze, uid };
export { clock } from '../storyboard/models.ts';
import type { Reference as FrameReference } from '../storyboard/models.ts';

export const fields = {
  'Live action': [
    'Camera setup',
    'Lens',
    'Shot size',
    'Angle',
    'Movement',
    'Lighting',
    'Location',
    'Sound',
    'Blocking',
  ],
  'B-roll': [
    'Subject',
    'Acquisition method',
    'Action',
    'Context',
    'Source type',
    'Editorial function',
  ],
  'Archive / stock': [
    'Search brief',
    'Asset requirements',
    'Rights reference',
    'Provenance',
    'Delivery format',
    'Substitutions',
  ],
  'Motion graphics': [
    'Animation brief',
    'Motion style',
    'Graphic layers',
    'Style reference',
    'Timing',
    'Data reference',
    'Delivery spec',
  ],
  'AI generation': [
    'Prompt brief',
    'Reference IDs',
    'Consistency constraints',
    'Disclosure',
    'Human review',
    'Fallback method',
  ],
  'Screen capture': [
    'Application',
    'Capture region',
    'Resolution',
    'Interaction sequence',
    'Cursor',
    'Privacy review',
  ],
  Diagram: [
    'Data reference',
    'Diagram brief',
    'Visual encoding',
    'Annotation',
    'Accuracy check',
    'Animation intent',
  ],
} as const;
export type Method = keyof typeof fields;
export const methods = Object.keys(fields) as Method[];
export type Spec = {
  [K in Method]: { kind: K; values: Partial<Record<(typeof fields)[K][number], string>> };
}[Method];
export function blankSpec(kind: Method): Spec {
  return { kind, values: {} };
}
export function readField(spec: Spec, key: string) {
  return (spec.values as Record<string, string>)[key] ?? '';
}
export function writeField(spec: Spec, key: string, value: string) {
  if (!(fields[spec.kind] as readonly string[]).includes(key))
    throw Error('This field belongs to a different execution method.');
  Object.assign(spec.values, { [key]: value });
}
export const priority = ['Essential', 'Supporting', 'Optional'] as const;
export const reviews = ['Draft', 'Needs review', 'In review', 'Approved', 'Rejected'] as const;
export const executions = [
  'Not started',
  'In progress',
  'Completed',
  'Needs rework',
  'Cancelled',
] as const;
export const availability = ['Unknown', 'Available', 'Missing', 'Pending', 'Not required'] as const;
export const destinations = [
  'Production Plan',
  'Resources',
  'Studio',
  'Media Acquisition',
  'Motion Design',
  'Capture Workflow',
  'AI Production Planning',
] as const;
export type Destination = (typeof destinations)[number];
export const routeNames: Record<Method, string> = {
  'Live action': 'Camera brief',
  'B-roll': 'Acquisition brief',
  'Archive / stock': 'Source and rights request',
  'Motion graphics': 'Motion design brief',
  'AI generation': 'Provider-neutral prompt package',
  'Screen capture': 'Capture specification',
  Diagram: 'Diagram and data brief',
};
export type RefKind = 'Storyboard' | 'Script' | 'Asset' | 'Claim' | 'Style' | 'Moment' | 'Beat';
export interface Source {
  id: string;
  kind: RefKind;
  version: string;
  label: string;
  available: boolean;
  change: string;
}
export interface Anchor {
  id: string;
  version: string;
  kind: RefKind;
  label: string;
}
export const capture = (s: Source): Anchor => ({
  id: s.id,
  version: s.version,
  kind: s.kind,
  label: s.label,
});
export interface Scene {
  id: string;
  title: string;
  upstream: string;
  image?: FrameReference;
}
export interface Requirement {
  id: string;
  kind: 'Asset' | 'Resource' | 'Rights' | 'Feasibility';
  label: string;
  state: (typeof availability)[number];
}
export interface Option {
  effortMinutes?: number | null;
  id: string;
  label: string;
  spec: Spec;
  assumption: string;
  tradeoff: string;
  setup: string;
  requirements: Requirement[];
}
export interface Shot {
  origin?: { documentId: string; revision: string; handoffId: string; warnings: string[] };
  id: string;
  revision: string;
  scene: string;
  number: string;
  intent: string;
  description: string;
  type: string;
  priority: (typeof priority)[number];
  spec: Spec;
  setup: string;
  ms: number;
  effortMinutes: number | null;
  critical: boolean;
  why: string;
  fallback: string;
  review: (typeof reviews)[number];
  execution: (typeof executions)[number];
  anchors: Anchor[];
  requirements: Requirement[];
  options: Option[];
  preferred: string;
  tags: string[];
  depends: string[];
}
export const categories = [
  'Establishing',
  'Master',
  'Evidence close-up',
  'Reaction',
  'Insert',
  'Detail',
  'Transition',
  'Demonstration',
  'Context',
  'Narration support',
] as const;
export interface Coverage {
  id: string;
  scene: string;
  category: string;
  state: 'Required' | 'Optional' | 'Intentionally omitted';
  reason: string;
  eligible: string[];
  method: Method | 'Any';
}
export interface Decision {
  id: string;
  shot: string;
  revision: string;
  shotRevision: string;
  before: string;
  after: string;
  reason: string;
  time: string;
  reviewer: string;
}
export interface Plan {
  id: string;
  workspace?: string;
  project?: string;
  revision: string;
  number: number;
  parent: string | null;
  scenes: Scene[];
  shots: Shot[];
  order: string[];
  coverage: Coverage[];
  decisions: Decision[];
}
export interface Snapshot {
  id: string;
  plan: Plan;
  sources: Source[];
  name: string;
  at: string;
}
export type Finding = {
  rule: string;
  shot: string;
  severity: 'Blocker' | 'Warning' | 'Review';
  condition: string;
  action: string;
  ref: string;
};
export function byId(p: Plan, id: string) {
  const s = p.shots.find((s) => s.id === id);
  if (!s) throw Error('Select an existing shot.');
  return s;
}
export function makeShot(
  id: string,
  scene: string,
  number: string,
  intent: string,
  method: Method,
  rev: string,
): Shot {
  return {
    id,
    scene,
    number,
    revision: rev,
    intent: intent.trim(),
    description: intent.trim(),
    type: 'Coverage',
    priority: 'Supporting',
    spec: blankSpec(method),
    setup: '',
    ms: 8000,
    effortMinutes: null,
    critical: false,
    why: '',
    fallback: '',
    review: 'Draft',
    execution: 'Not started',
    anchors: [],
    requirements: baseRequirements(method),
    options: [],
    preferred: '',
    tags: [],
    depends: [],
  };
}
export function baseRequirements(method: Method): Requirement[] {
  return [
    { id: 'asset', kind: 'Asset', label: 'Visual source or production material', state: 'Unknown' },
    {
      id: 'resource',
      kind: 'Resource',
      label: routeNames[method] + ' resources',
      state: 'Unknown',
    },
    { id: 'rights', kind: 'Rights', label: 'Usage rights', state: 'Unknown' },
    { id: 'feasibility', kind: 'Feasibility', label: 'Technical feasibility', state: 'Unknown' },
  ];
}
export function saveSnapshot(plan: Plan, sources: Source[], name: string): Snapshot {
  if (!name.trim()) throw Error('Name the snapshot.');
  return freeze({
    id: uid('SNAP'),
    plan: clone(plan),
    sources: clone(sources),
    name: name.trim(),
    at: new Date().toISOString(),
  });
}
