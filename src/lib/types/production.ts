// Domain records stay in their owning modules. Only cross-owner references travel here.
export type { Idea } from './ideas.ts';
export type { ResearchSource, Claim as ResearchClaim } from '../research/models.ts';
export type { Beat as NarrativeBeat } from '../narrative/models.ts';
export type { Moment as KeyMoment } from '../key-moments/models.ts';
export type { EditorialScene as Scene } from '../scenes-topics/models.ts';
export type { Finding as DiagnosticFinding } from '../story-diagnostics/models.ts';
export type { Draft as ScriptDocument, Block as ScriptBlock } from '../script/models.ts';
export type { Panel as StoryboardPanel } from '../storyboard/models.ts';
export type { Shot as ShotDefinition } from '../shot-list/models.ts';
export type {
  Requirement as ProductionRequirement,
  WorkPackage,
  Deliverable as DeliverableContract,
} from '../blueprint/models.ts';
export type { Item as ScheduledWorkItem, Plan as RunwayScenario } from '../runway/models.ts';
export type {
  Policy as GatePolicy,
  Evaluation as ReadinessEvaluation,
} from '../readiness/models.ts';

export const owners = {
  idea: 'Ideas Lab',
  cluster: 'Ideas Lab',
  mutation: 'Ideas Lab',
  source: 'Research Lab',
  claim: 'Research Lab',
  evidence: 'Research Lab',
  researchRun: 'Research Lab',
  beat: 'Narrative Structure',
  structure: 'Narrative Structure',
  transcript: 'Transcript',
  opportunity: 'Scenes & Topics',
  teachingProposal: 'Teaching Flow',
  repair: 'Story Diagnostics',
  moment: 'Key Moments',
  scene: 'Scenes & Topics',
  objective: 'Teaching Flow',
  finding: 'Story Diagnostics',
  comparison: 'Compare Versions',
  block: 'Script',
  section: 'Script',
  panel: 'Storyboard',
  shot: 'Shot List',
  requirement: 'Blueprint',
  package: 'Blueprint',
  contract: 'Blueprint',
  deliverable: 'Blueprint',
  schedule: 'Runway',
  item: 'Runway',
  researchProject: 'Research Lab',
  gate: 'Readiness',
  episode: 'Series Studio',
  asset: 'Library',
  skill: 'AI System',
  timeline: 'Studio',
} as const;
export type Kind = keyof typeof owners;
export interface WorkspaceRef {
  workspaceId: string;
}
export interface ProjectRef extends WorkspaceRef {
  projectId: string;
}
export interface EntityRef extends ProjectRef {
  module: (typeof owners)[Kind];
  entityType: Kind;
  entityId: string;
}
export interface RevisionRef extends EntityRef {
  revisionId: string;
}
export type SourceRef = RevisionRef;
export interface PreviewOrigin {
  schemaVersion: 1;
  sourceRef: RevisionRef;
}
export function previewOrigin(
  scope: ProjectRef,
  kind: Kind,
  id: string,
  revision: string | number,
): PreviewOrigin {
  return { schemaVersion: 1, sourceRef: ref(scope, kind, id, String(revision)) };
}
export type Descriptor = {
  ref: RevisionRef;
  label: string;
  eligible: boolean;
  inputs: RevisionRef[];
};
export type HandoffManifest = {
  schemaVersion: 1;
  id: string;
  source: RevisionRef;
  destination: RevisionRef;
  references: RevisionRef[];
  assumptions: string[];
  issues: string[];
  validation: string[];
  preview: string;
  requiresApproval: true;
  status: 'Preview' | 'Rejected' | 'Cancelled' | 'Applied locally';
  reviewer?: string;
  appliedRevision?: string;
};
export function ref(scope: ProjectRef, kind: Kind, id: string, revision: string): RevisionRef {
  if (
    ![scope.workspaceId, scope.projectId, id, revision].every(
      (x) => typeof x === 'string' && x.trim(),
    ) ||
    !Object.hasOwn(owners, kind)
  )
    throw Error('A scoped identifier and exact revision are required.');
  return {
    workspaceId: scope.workspaceId,
    projectId: scope.projectId,
    module: owners[kind],
    entityType: kind,
    entityId: id,
    revisionId: revision,
  };
}
export function identity(r: EntityRef) {
  return JSON.stringify([r.workspaceId, r.projectId, r.module, r.entityType, r.entityId]);
}
export function sameScope(a: ProjectRef, b: ProjectRef) {
  return a.workspaceId === b.workspaceId && a.projectId === b.projectId;
}
